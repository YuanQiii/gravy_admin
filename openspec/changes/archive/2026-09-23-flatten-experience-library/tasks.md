## 1. 文件移动（`docs/experience/` 平铺）

- [x] 1.1 把 `docs/experience/pitfalls/README.md` 移到 `docs/experience/pitfalls.md`（用 `mv`，**不用 `git rm` / `git mv`**：本工作区 `git rm` 会清空该文件所在整个目录），验证：新路径存在、旧路径不存在 → **通过**（`ls docs/experience/` 见 `pitfalls.md`）
- [x] 1.2 同法把 `docs/experience/patterns/README.md` 移到 `docs/experience/patterns.md`，验证：新路径存在、旧路径不存在 → **通过**
- [x] 1.3 删掉两个空目录（`rmdir docs/experience/pitfalls docs/experience/patterns`），验证：`ls docs/experience/` 只有 `README.md`、`pitfalls.md`、`patterns.md` 三项，无子目录 → **通过**

## 2. 内部相对链接重算（文件位置深度 3 → 2）

- [x] 2.1 修正 `pitfalls.md` 的 6 条相对链接（`../README.md` → `README.md`；`../../deployment.md` 等 → `../deployment.md`），验证：`grep -o '](\.\./[^)]*)' docs/experience/pitfalls.md` 的输出逐条 `ls` 均存在 → **通过**（改写 6 条，现存 3 条 `../` 级别链接目标全部存在）
- [x] 2.2 修正 `patterns.md` 的 12 条相对链接（`../../../packages|apps|prisma/...` → `../../...`），验证：同上逐条 `ls` 均存在 → **通过**（改写 12 条，10 个目标全部存在）

## 3. 外部引用同步（含规格「目录改名后四处表述一致」Scenario 列出的四处）

- [x] 3.1 `AGENTS.md` 三处：第 32 行「知识位置」表的 `pitfalls/` 与 `patterns/`、第 89 行路由表链接、第 157 行红线表的 glob `docs/experience/*/README.md`、第 193 行「已知缺陷」第 4 条链接，验证：`grep -n "experience" AGENTS.md` 无 `/README.md` 形态残留，且 `wc -l AGENTS.md` 仍 ≤ 200 → **通过**（4 处全改；行数 **200**，未越限；红线表实测值由「最大 53」校正为 **最大 54（`pitfalls.md`）**）
- [x] 3.2 `CONTEXT.md` 的 `Experience library` 词条（含 `_Avoid_` 相关表述），验证：`grep -n "pitfalls\|patterns" CONTEXT.md` 输出为新形态 → **通过**
- [x] 3.3 `docs/README.md` 的 explanation 索引行，验证：`grep -n "pitfalls\|patterns" docs/README.md` 输出为新形态 → **通过**
- [x] 3.4 `docs/experience/README.md` 的内容清单、维护约定第 7 条、结构约定末段，验证：`grep -n "pitfalls\|patterns" docs/experience/README.md` 输出为新形态 → **通过**（另：结构约定末段改为「三个平铺文件 + 平铺是规格要求」，并把重复的 ≤60 行阈值改为指回 `AGENTS.md` 红线表）

## 4. 验收

- [x] 4.1 逐条核对自检覆盖范围之外的引用并记录结论，验证：变更验收清单里逐条写明去向 → **通过**，逐条去向如下：
  - `openspec/changes/archive/2026-09-22-converge-constraint-docs-system/{proposal,tasks}.md`、`archive/2026-09-23-retire-wayfinder/tasks.md` → **历史记录，不改**（记录变更当时的路径，改写等于篡改历史）
  - `docs/adr/0017-constraint-docs-single-routing-table.md`（1 处）→ **不改**（ADR 记录当时事实；改名影响由 ADR 补充说明承担）
  - `reports/dir-structure-audit-20260923.md`、`tmp/文档体系重构方案.md` → **不改**（两者均 gitignored 快照 / 草稿，不进仓库）
- [x] 4.2 `node scripts/check-docs.mjs`（即 `pnpm docs:check`）→ `All passed`，验证：退出码 0 → **通过**（40 文件 All passed；移动过程中它先报出 `AGENTS.md` 两处死链，确认了该门禁是本次有效的验收入口）
- [x] 4.3 `openspec validate flatten-experience-library --strict` 通过，验证：MODIFIED 块携带了原 Requirement 的全部 Scenario（少一条即报错）→ **通过**（`Change 'flatten-experience-library' is valid`）
- [x] 4.4 提交：本次为「结构 + 契约」单一关注点，全部改动同笔（文档路径移动与引用它的文档存在状态依赖，分笔会让中间树出现死链），验证：对该笔执行 `git archive <sha> | tar -x` 后在其中跑 `check-docs.mjs` 仍 All passed → **通过**。实际落三笔（先于本变更存在的两个关注点必须先清，见下节）：`a6c8d42` 退役 `.archify`（12 文件 / +1 −73863）· **`96d42e7` 本变更**（11 文件 / +154 −24，含两处重命名 R074 / R081，附带 `flatten-experience-library` 变更目录）· `851f210` memory 笔记。三笔各自 `git archive` 出来的树里 `check-docs.mjs` **均为 All passed**，中间树无死链。

## 5. 归档

- [x] 5.1 `openspec archive flatten-experience-library`，验证：`openspec/specs/constraint-docs/spec.md` 的措辞已同步为平铺形态，`openspec list` 无该变更 → **通过**。归档落点 `openspec/changes/archive/2026-09-23-flatten-experience-library/`；主规格该 Requirement 已改为平铺措辞，且**原 2 条 Scenario 完整保留** + 新增「遍历经验层只见平铺文件」（若 MODIFIED 未载全原 Scenario，归档会把它们丢掉）；`openspec list` → No active changes；`openspec validate --specs` → **13 passed**；`node scripts/check-docs.mjs` → **All passed**。


---

## 提交顺序（原为阻塞，已解决）

工作区里先于本变更存在两笔未提交的关注点，且与本变更**落在同一批文件上**（`AGENTS.md`、`docs/experience/README.md`、原 `pitfalls/README.md`）：

1. `.archify` 退役（10 个删除 + `.gitignore` + 原 `pitfalls/README.md` 里的陈述修正）—— 已暂存；
2. 经验库条目约定上移 / 格式放宽 —— 未暂存，且其所在文件已被本次移动改写。

因此「单一关注点同笔」在**先提交第 1 笔**之前无法达成（索引里 `docs/experience/pitfalls/README.md` 还停在旧路径）。解决方式：先落 `.archify` 退役（`a6c8d42`），再落本变更（`96d42e7`，把"结构平铺"与其文件内的"条目约定"合为一笔 —— 同一库的同一次整理，硬拆会让中间树自相矛盾），最后 memory 笔记（`851f210`）。

**注**：本文件的 4.4 勾选发生在 `96d42e7` 之后，故这一行改动会随归档步一起入库。

