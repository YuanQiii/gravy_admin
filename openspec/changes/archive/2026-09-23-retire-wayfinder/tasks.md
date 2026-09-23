## 1. 决策记录

- [x] 1.1 新增 `docs/adr/0019-retire-wayfinder-in-favour-of-openspec.md`：决策（退役 wayfinder、专题规划归口 openspec）、背景（四 ticket 中三个的实质内容已由代码落地 + 双轨维护成本）、遗产去向（逐项指向新家）、**禁止重开项**（从 map 的 `Out of scope` / `Notes` 迁入），关联 ADR 0017（其决策 3 的减项）与 ADR 0014。验证：文件存在；`docs:check` 报 0 死链 —— **通过**。

## 2. 规格改写

- [x] 2.1 生成 delta `specs/constraint-docs/spec.md`：`## MODIFIED Requirements` 整块承载「文档自检的覆盖范围与检查项」（19 行 / 3 个 Scenario），SHALL 文本的覆盖清单移除 `wayfinder/`。验证：脚本从主规格提取并断言锚点恰好命中 1 次，产物与手写 delta **逐字一致** —— **通过**。
- [x] 2.2 直接编辑主规格 `openspec/specs/constraint-docs/spec.md` 同一 Requirement 的 SHALL 文本，移除覆盖清单末尾的 `wayfinder/`。验证：`grep -c 'wayfinder'` = **0** —— **通过**。

## 3. 代码与 CI

- [x] 3.1 `scripts/check-docs.mjs`：`extraDirs` 去掉 `wayfinder`（第 71 行；同文件头部注释第 16 行的举例一并改）。验证：`node scripts/check-docs.mjs` 的覆盖文件数由 44 降到 **39**（= wayfinder 的 5 个文件），输出行里不再出现 `wayfinder`，退出码 0 —— **通过**。
- [x] 3.2 `.github/workflows/docs-check.yml`：`paths` 移除 2 处 `'wayfinder/**'`。验证：`grep -c 'wayfinder'` = **0** —— **通过**。

## 4. 文档引用清理

- [x] 4.1 `AGENTS.md`「知识位置」表移除 `wayfinder/` 一行（6 → 5 处）。验证：`grep -c 'wayfinder' AGENTS.md` = 0；`docs:check` 无死链 —— **通过**。
- [x] 4.2 `docs/project-structure.md` 移除该目录条目 —— **通过**。
- [x] 4.3 `README.md` 与 `README.zh-CN.md` 各移除 2 处（目录树 + 文档索引表）—— **通过**。
- [x] 4.4 `docs/adr/0014-*.md` 的「补充决定」表述改为指向 ADR 0019，并补明该三条的权威来源是 ADR 0014 自身。验证：文件内 `wayfinder` 仅剩 ADR 0019 的**文件名**（2 处），无指向已删目录的路径 —— **通过**。
- [x] 4.5 **额外**：`docs/adr/0017` 追加一行前向指引（决策 3 的知识位置 6 → 5 处），避免读者照旧清单去找已删目录 —— **通过**。
- [x] 4.6 **额外**：`docs/experience/pitfalls/README.md` 本轮早些时候新增的那条把 wayfinder 当作"不可删"的先例，已改写为「先收口归档、收口后删除才是正当收尾」（两步而非二选一），并链接 ADR 0019 —— **通过**。行数 53 不变。

## 5. 遗产接收与目录移除

- [x] 5.1 收口四个 ticket：T01/T02 核对（Resolution 完整、已 closed）；T03/T04 写 Resolution（结论 = **前提已过期 / 已由代码落地**，逐条给证据 `文件:行`），全部 `status: closed`。`map.md` 补完四条「Decisions so far」、`status: retired`、「Not yet specified」清空并注明已由 T03 结清（且定案与当时预设相反）。验证：`grep -c 'status: open'` = 0 —— **通过**。
- [x] 5.2 把 mall 的 `touchSessionByJti` 零调用点登记进 `AGENTS.md`「已知缺陷与待确认」第 7 条（含复核方式与"不要顺手删 / 不得改成有状态"的边界）—— **通过**。
- [x] 5.3 `rm -r wayfinder`（**用 `rm` 不用 `git rm`**：本工作区 `git rm` 会清空同目录其他文件），随后 `git add -A wayfinder`。验证：`ls wayfinder` 不存在 —— **通过**。
- [x] 5.4 `.github/CODEOWNERS`：删除死规则 `hermes/  @gvray`（该目录已于 2026-09-22 改名 `docs/experience/`，全仓零命中）；新增 `openspec/specs/  @gvray`。验证：`grep -c 'hermes'` = 0 —— **通过**。

## 6. 门禁与归档

- [x] 6.1 `node scripts/check-docs.mjs` → All passed，退出码 0 —— **通过**。
- [x] 6.2 四个 workspace typecheck → 全部 **PASS (exit 0)** —— **通过**。
- [x] 6.3 `openspec validate retire-wayfinder --strict` → valid —— **通过**。
- [x] 6.4 `openspec archive retire-wayfinder -y`，随后 `openspec validate --specs`。验证：归档名为 `2026-09-23-retire-wayfinder`；Totals 为 `+ 0, ~ 0, - 0, → 0` 且 **"Specs already in sync; no files changed"**（因先直编了主规格，delta 与主规格已一致）；`validate --specs` **13 passed / 0 failed** —— **通过**。
- [x] 6.5 归档后核对「主规格 = delta」：归档输出的 "Specs already in sync; no files changed" 即该核对的机器结论；另人工复核主规格第 78 行的覆盖清单已不含 `wayfinder/` —— **通过**。

## 实施记录

- **delta 由脚本从主规格提取 + 断言**：Requirement 块 19 行 / 3 个 Scenario，锚点命中恰好 1 次，产物与手写 delta 已 diff 校验逐字一致。未手抄。
- **一处数字修正**：proposal 初稿把覆盖文件数写成 `44 → 42`，实测是 **44 → 39**（wayfinder 是 5 个文件），proposal 已就地改正。
- **admin 的 IP 伪造面一并修复**（属 T04 第 3 问的遗留，非独立议题）：删除 `apps/admin/src/modules/auth/auth.service.ts` 的私有 `getClientIp`（原按 `x-forwarded-for → x-real-ip → x-client-ip → x-cluster-client-ip` **无条件**取头）与随之悬空的窄接口 `RequestWithHeaders`，改为消费 `@gvray/core` 的 `clientIpResolver`；`login` 的第二参数由 `req?: RequestWithHeaders` 放宽为 `req?: Request`。**复测**：admin typecheck exit 0；该文件 eslint **903 → 885 error（反降 18，棘轮不会响）**；全仓**无任何测试断言过 XFF 被采信**（`grep 'x-forwarded-for|getClientIp' --include=*.spec.ts` 零命中），故删除旧实现不破坏既有断言。
- **AGENTS.md 顶到行数上限（需留意）**：加入 T04 残余开口的「已知缺陷」条目后，根文件 **199 → 200 行**，正好等于 `≤ 200` 上限——**零余量**。本次所有对它的编辑都做成行数中性。规模红线表的数值已就地复测更新：常读核心 **1071 → 1099**、根文件 **197 → 200（标注"已顶到上限"）**、单篇语料最大 90、包级 33/23/23、经验库单篇 53 均未变。
  → **下一次往根文件加内容之前，必须先做 ADR 0017 已预告的那次下沉**（「已知缺陷与待确认」整节 → 语料篇），否则直接违反 `constraint-docs` 规格的行数 Requirement。
- **附带修正**：规模红线表在本次之前就已过期（记录根文件 197，实测 199），一并改为实测值并把表头日期更新为 2026-09-23。
- **未跑全仓 fmt**：基线即 212 文件 FAIL，且本次改动的 TS 文件在该基线内已不合规（棘轮只卡"基线合规 → 现在不合规"），故不构成新失败。**跑了**全量单测。

### 归档结论

- 归档名 `2026-09-23-retire-wayfinder`；归档时 18/20 tasks（6.4/6.5 为归档动作本身，现已补勾）。
- `openspec validate --specs` → **13 passed / 0 failed**；`openspec list` → **No active changes**（回到干净起点）。
- 归档输出的 `+ 0, ~ 0, - 0, → 0` + "Specs already in sync; no files changed" 说明**主规格与 delta 已一致**，归档未再改动主规格——这正是 tasks 2.2 先直编主规格的预期结果。
- **全量单测 48 suites / 305 tests 全绿**（含 `packages/core/src/core/client-ip.resolver.spec.ts`）。
