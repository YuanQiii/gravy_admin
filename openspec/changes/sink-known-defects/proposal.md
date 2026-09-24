## Why

根 `AGENTS.md` 已顶到规格红线（≤200 行，实测 200，零余量），而「已知缺陷与待确认」一节占 37 行且内容是**状态**而非"每个任务必读的规则"。ADR 0017 在当年就有预告："它是状态而非规则，若继续增长，下一次取舍应是把该节整体下沉为语料篇"。不下沉，后续修订（拆解 `workflow.md`、内联每任务内容）就没有行数可用。

## What Changes

- **BREAKING（路径）**：`AGENTS.md`「已知缺陷与待确认」整节（2 条已修 + 7 条待确认，约 37 行）下沉为语料 `.agents/project/known-defects.md`；根文件只保留一行指针，并在任务路由表加一行（触发条件：复现异常 / 排查 / 改任何模块前）。
- 同步 4 处指向旧家的指针：`.agents/project/architecture.md`、`.agents/project/database.md`、`docs/experience/pitfalls.md`、`CONTEXT.md` 的 `Permission-cache invalidation` 词条。
- 搬运时修正节内 3 条相对链接的深度（原从仓库根解析，现从 `.agents/project/` 解析）：`docs/experience/pitfalls.md`、`.agents/project/database.md`、`docs/adr/0019-*.md`。
- spec（`constraint-docs`）两个 Requirement 的"当前状态归处"措辞同步。
- 根文件预期 200 → 约 166 行，为变更 `dissolve-workflow-doc` 腾出行数。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `constraint-docs`: ①「状态描述的唯一家与强制状态标注」——已知缺陷的家从根文件一节改为语料 `known-defects.md`（根文件只留指针），"新增一条已知缺陷" Scenario 同步；②「经验层的内容类型与条目退休」——"当前状态 SHALL 归根文件的「已知缺陷与待确认」"改为归语料 `known-defects.md`。

## Impact

- 新语料篇约 40 行（红线：语料单篇 ≤100 ✅；根文件降至约 166 行，红线 ≤200 ✅）。
- ADR 0017 / 0019 对该节的提及属**历史记录，不改**。
- 验收入口：`pnpm docs:check`（会验证 4 处新指针与搬运后的链接深度）+ `openspec validate --strict`。
