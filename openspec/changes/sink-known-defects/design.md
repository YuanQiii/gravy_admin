## Context

「已知缺陷与待确认」现在是根文件的**状态单一所有者**（规格「状态描述的唯一家与强制状态标注」钉住），共 2 条已修 + 7 条待确认，约 37 行。根文件 200 行零余量，本次下沉既执行 ADR 0017 的预告，也为 `dissolve-workflow-doc` 腾行数。两个先于本变更的既成事实：经验库已扁平（`flatten-experience-library` 已归档）；技能口径的分支测试已判定 `workflow.md` 非分支。

## Goals / Non-Goals

**Goals:** 状态单一所有者迁到语料 `known-defects.md`；根文件 ≤200 行且有余量；全部指针同步；`docs:check` / `validate --strict` 绿。

**Non-Goals:** 不改任何一条缺陷的结论与复核方式（纯搬运，一字不改结论）；不动 ADR 0017 / 0019 的历史提及；不新建其他语料篇；不顺带做 `workflow.md` 拆解（那是下一个变更）。

## Decisions

1. **落点名 `known-defects.md`**（语料目录内，与既有 9 篇同层）：它是"状态"而不是任务分支——规格原本就把它与规则区分，故不伪装成分支文档；路由表行写触发条件（复现异常 / 排查 / 改任何模块前）。
2. **纯搬运**：结论与复核方式一字不改——本变更只动"家"，不动"内容"；内容修订留给各自的处理变更。
3. **链接深度重算**：搬运后从 `.agents/project/` 解析，`docs/experience/pitfalls.md` → `../../docs/experience/pitfalls.md`、`.agents/project/database.md` → `database.md`、`docs/adr/0019-*.md` → `../../docs/adr/0019-*.md`（`docs:check` 是验收入口）。
4. **历史指针不改**：ADR 0017（决策 3 与预告）、ADR 0019（决策 6）记录的是当时的家；改动它们等于篡改决策记录。

## Risks / Trade-offs

- 状态文档"不在每个任务必读路径上"：以路由表行 + 排查场景触发补偿；代价低于根文件被状态内容占满。
- 已知缺陷条目里 4 条相对链接若漏改，`docs:check` 报死链（期望行为）。
- 后续若状态条目继续增长，`known-defects.md` 受语料单篇 ≤100 行红线约束——按既有约定按主题拆分需另走变更。
