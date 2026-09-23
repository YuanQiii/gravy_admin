## Why

本仓同时存在两套做同一件事的机制：`wayfinder/`（在役专题地图：`map.md` + `tickets/`）与 openspec（`specs/` 行为契约 + `changes/` 提案流水线 + `archive/`）。两者都承载"一个专题的目标、已定决策与待办"。

2026-09-23 逐个核对四个 ticket 后暴露了两个事实：① **四个 ticket 中三个的实质内容早已由代码落地**（T01 的 Resolution 首句即"本 ticket 的前提已过期"；T03 的三问全部能在 `customer-activity` 与服务/控制器注释里读到答案；T04 四问中三问已落地）——地图不是被当作决策入口使用的，而是在代码跑完之后才被收口，规划价值未兑现，只剩事后记账；② 双轨维护成本已经显现——T01/T02 的收口必须同时写 ticket、改 ADR 0014、改 `openspec/specs/`，而 map 只是索引、细节只在 ticket（T01+T02 共 46 非空行 → map 仅 5 行要点），每次收口都要人工在三处对齐。

判据与 ADR 0017 决策 1 同源：**没有物理约束，「唯一事实源」就会长出副本并漂移**。openspec 有 CLI + `validate` + CI，wayfinder 在本仓只有人自觉——有强制力的一方胜出。故退役 wayfinder，专题规划归口 openspec。

## What Changes

- **删除 `wayfinder/`**（`map.md` + `tickets/t01..t04`）；本仓不再使用该机制，"专题推进一律走 openspec"成为硬规则。
- `AGENTS.md` 的「知识位置」表**移除 `wayfinder/` 一行**（登记的知识载体 6 → 5 处）。
- **`docs:check` 的扫描范围移除 `wayfinder/`**（覆盖文件数 44 → **39**，实测），这是本次唯一的行为契约变更。
- `.github/workflows/docs-check.yml` 的 `paths` 移除 2 处 `'wayfinder/**'`（否则删除后该 workflow 永不再触发）。
- 同步移除 `docs/project-structure.md`、`README.md`、`README.zh-CN.md` 中的该目录条目；`docs/adr/0014` 中指向 wayfinder ticket 的措辞改为指向新增的 ADR 0019。
- 新增 **ADR 0019** 记录决策、依据、遗产去向，并**接收 map 的「Out of scope」禁止重开项**（无状态 access token / 状态化会话，Q5 已否决；非 mall 端修复）。
- **遗产不随目录消失**：T01/T02 的决策已在 ADR 0014 + `openspec/specs/inquiry/`；T03 的结论已由 `apps/mall/src/modules/customer-activity/` 代码承载；T04 的残余开口（`touchSessionByJti` 在 mall 零调用点）登记进 `AGENTS.md` 的「已知缺陷与待确认」。全文在 git 历史 `9e8fe74` 可完整取回。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `constraint-docs`：Requirement「文档自检的覆盖范围与检查项」的 SHALL 文本移除 `wayfinder/`，其 3 个 Scenario（死链被拦截 / 故意违规探针可拦住 / 不误报）**断言与前提均不变**，故用 `MODIFIED` 承载全部 3 个 Scenario，不新增也不删除场景。

## Impact

- **目录**：`wayfinder/`（5 个文件 / 137 行）整体删除。
- **代码**：`scripts/check-docs.mjs` 的扫描范围常量去掉 `wayfinder`（`check-docs.mjs` 的 `docs/` 已递归覆盖 `docs/experience/`，故「extra」列表去掉 `wayfinder` 后仍需保留 `docs` 之外的项）。无运行时业务代码改动。
- **CI**：`.github/workflows/docs-check.yml` 的 `paths`（2 处）；`ci.yml` 未引用 wayfinder，不受影响。
- **文档**：`AGENTS.md`（知识位置表）、`docs/project-structure.md`、`README.md`、`README.zh-CN.md`、`docs/adr/0014`、`CONTEXT.md` 无需改（词条表未收录该机制）。新增 `docs/adr/0019-*.md`。
- **规格**：`openspec/specs/constraint-docs/spec.md` 一个 Requirement 的 SHALL 文本。
- **依赖**：无新增、无删除。
- **数据 / 运行时**：无影响——本次不含任何业务代码、schema、迁移或配置变更。
- **不可逆性**：目录删除在 git 历史中可回滚（`git show 9e8fe74:wayfinder/...`），本 ADR 属"已记去向的退休"，符合 `docs/experience/README.md` 维护约定 6「条目必须能退休」。
