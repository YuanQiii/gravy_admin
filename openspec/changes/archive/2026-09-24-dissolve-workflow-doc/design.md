## Context

`workflow.md` 的逐节判定与引用面核查已完成（见 proposal.md）；本仓语料模型已由 `flatten-experience-library` 与 `sink-known-defects` 两个变更确立：**语料 = 按任务分支切分的文档 + 状态家**，非分支内容一律内联根文件或删除。根文件现 167 行（红线 ≤200）。

## Goals / Non-Goals

**Goals:** 语料回到"纯任务分支"模型（9 篇）；根文件路由表不再含自我指涉行；`docs:check` 全绿。

**Non-Goals:** 不新增任何语料篇；不改根文件硬规则；不动 `architecture.md` 既有内容（只追加配方节）。

## Decisions

1. **「添加新模块」并入 `architecture.md` 而非独立成篇**：路由表"新增或重构业务模块"已指向 `architecture` + `dto-swagger` + `permissions` 三篇，配方放进 `architecture.md` 是同一触发条件的第四块拼图；独立成篇会再造一个薄文件（违背"少量长文件"约定）。
2. **搬运时保留原指针、不吸收规则**：配方 7 步中涉及守卫用法 / 权限码 / DTO 的条目保持"以 `AGENTS.md` 硬规则 / `permissions.md` 为准"的指针形态——吸收它们就会复述。
3. **`skip_specs: true`**：spec 未钉 `workflow.md`（grep 零命中），无行为契约变化；不发明规格条目凑 delta。
4. **删除而非改名**：非分支内容全部有家（根文件 / `database.md` / 路由表），改名留壳只会保留一个空文件。

## Risks / Trade-offs

- 「添加新模块」配方若被别处引用会断链——已核：全仓对 `workflow.md` 的引用仅根路由表一行。
- 语料模型变化（允许状态家 + 分支文档混合后，状态家之外又删了一个非分支）——不触及 spec 措辞；若未来要给"语料篇目类型"立规矩，届时开变更。
