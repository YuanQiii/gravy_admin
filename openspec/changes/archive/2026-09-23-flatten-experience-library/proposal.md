## Why

经验库的两个桶各自是"目录 + 目录里唯一一个 `README.md`"（`docs/experience/pitfalls/README.md`、`patterns/README.md`）。桶里只有一个文件时，这层目录包装不产生任何收益：路径白多一级，读者每次都要在脑中剥掉一层；而真正起索引作用的 `docs/README.md` 并不在桶里。本仓同族结构（`docs/adr/`、`docs/` 顶层）都是平铺文件，经验库是唯一的例外。

## What Changes

- **BREAKING（工作副本路径）**：两个桶文件上移一层 —— `docs/experience/pitfalls/README.md` → `docs/experience/pitfalls.md`；`docs/experience/patterns/README.md` → `docs/experience/patterns.md`；两个空目录删除。
- 同步全部外部引用：`AGENTS.md` 的「知识位置」表与「已知缺陷」第 4 条链接、`AGENTS.md` 红线表里 `docs/experience/*/README.md` 的 glob、`CONTEXT.md` 的 `Experience library` 词条与 `_Avoid_` 相关表述、`docs/README.md` 的 explanation 索引行、`docs/experience/README.md` 的内容清单与维护约定第 7 条。
- **重算 18 条内部相对链接的深度**（`pitfalls` 6 条 + `patterns` 12 条；文件位置由深度 3 变为深度 2）。
- **不动**：条目内容与编号、两桶的划分、`docs/adr/`（历史记录）、`openspec/changes/archive/`（历史）、`.github/CODEOWNERS`（用的是目录级 `docs/experience/`，仍匹配）、`scripts/check-docs.mjs`（其「语料目录禁 `README.md` 索引」规则只作用于语料目录，`docs/` 属 `extraDirs`）。

## Capabilities

### New Capabilities

无 —— 本变更不引入新能力。

### Modified Capabilities

- `constraint-docs`: 「经验层的内容类型与条目退休」这条 Requirement 的措辞从「踩坑 `pitfalls/` 与可复用模式 `patterns/`」改为平铺文件形态（`pitfalls.md`、`patterns.md`），并新增一条「遍历经验层只见平铺文件」的 Scenario。改名/移动时的四处同步义务不在此重写——它已由同规格的「引用完整性随删除与改名同步」Requirement 承担。

## Impact

- 受影响文件：`AGENTS.md`（3 处）、`CONTEXT.md`（1 处）、`docs/README.md`（1 处）、`docs/experience/README.md`（4 处）、两个桶文件自身的 18 条相对链接。
- 不受影响：条目内容与编号；`docs/adr/0017`（ADR 记录当时事实，含旧路径属历史，不追改）；`openspec/changes/archive/`；`CODEOWNERS`；门禁脚本逻辑。
- 验收入口：`pnpm docs:check`（`scripts/check-docs.mjs` 按被检文件自身目录解析链接，正是本次唯一能自动抓出漏改的地方）。
