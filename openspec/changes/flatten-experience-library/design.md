## Context

现状与动机见 `proposal.md`。塑造本方案的三条约束：

- `openspec/specs/constraint-docs/spec.md` 把桶名写进了 SHALL（`pitfalls/`、`patterns/`）→ 改结构必须先改契约，不能只重命名。
- `pnpm docs:check` 的相对链接校验**按被检文件自身目录解析**（不是仓库根）→ 文件上移一层后，所有 `../` 深度变化都会被它抓出来。这正是本次唯一的自动验收入口。
- `scripts/check-docs.mjs` 的「语料目录不得含 `README.md` 索引」规则只作用于语料目录；`docs/` 属 `extraDirs`，索引合法 → 本变更不会被门禁拦，漏改链接只能靠人 + `docs:check` 自己发现。

另有两条例本仓实测教训直接适用：① 改名或移动目录后**必须重算相对链接深度**（曾一次抓到 13 条死链）；② 本工作区的 `git rm` 会清空该文件所在整个目录（已三次复现）→ 用 `mv` + `git add -A`。

## Goals / Non-Goals

**Goals:**

- `docs/experience/` 平铺为三个文件：`README.md`、`pitfalls.md`、`patterns.md`。
- 全部引用与相对链接同步，`pnpm docs:check` All passed。
- `constraint-docs` 规格的结构措辞与仓库实际一致。

**Non-Goals:**

- 不改条目内容、编号、两桶划分，不给条目补号或拆长条。
- 不追改历史记录里的旧路径：`openspec/changes/archive/*`、`docs/adr/0017`（ADR 记录当时事实）、`reports/`。
- 不改 `scripts/check-docs.mjs` 的任何规则。

## Decisions

1. **选平铺（A）而非"只去掉文件名"（B）**：用户目标是"目录别绕"；B 得到的是 `pitfalls/pitfalls.md`，那层包装仍在，没解决问题。
2. **走 openspec 变更而不直接改名**：`spec.md:149` 的 SHALL 写了桶名，直接改名会让契约与实现立刻不一致，而 `validate` 抓不到文书层面的偏离。
3. **同步范围照 spec 既有 Scenario 执行**（「目录改名后四处表述一致」）：根文件「知识位置」表、`CONTEXT.md` 词条、`docs/README.md` 索引、经验层自身 README；本变更另加两处 —— `AGENTS.md` 红线表里 `docs/experience/*/README.md` 的 glob、`AGENTS.md`「已知缺陷」第 4 条的链接。
4. **移动用 `mv` + `git add -A docs/experience`**，不用 `git mv` / `git rm`（本工作区已知异常）。
5. **不新增索引**：桶文件上移后仍只由 `docs/README.md` 索引，不为经验层再建第二份映射（ADR 0017）。

## Risks / Trade-offs

- **漏改相对链接** → `docs:check` 报死链。这是期望行为，也是本次验收的核心判据；覆盖范围之外的引用按「引用完整性随删除与改名同步」Requirement 在验收清单里逐条核对。
- **平铺后条目增长需要按主题拆分**（单文件 >60 行）时，又会需要目录 → 届时另开变更。代价可接受：`AGENTS.md` 红线表已把经验库单篇锁在 ≤60 行，短期不会触发。
- **契约被收紧**：规格新增"平铺"这一形态约束后，未来的整理方向被限定。这是刻意的 —— 本仓的立场是结构也属契约，而不是自由发挥的装饰。
