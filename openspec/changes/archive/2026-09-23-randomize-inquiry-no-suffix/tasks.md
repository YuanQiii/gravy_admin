## 1. 常量收口

- [x] 1.1 `inquiry.constant.ts`：`INQUIRY_NO_SEQ_LENGTH` 更名 `INQUIRY_NO_SUFFIX_LENGTH`，新增 `INQUIRY_NO_SUFFIX_MIN = 1` / `INQUIRY_NO_SUFFIX_MAX = 10 ** LENGTH - 1`，删除 `INQUIRY_NO_FORMAT`；`INQUIRY_NO_PREFIX` 保留并成为前缀真值源。验证：`grep -rn "INQUIRY_NO_SEQ_LENGTH\|INQUIRY_NO_FORMAT" --glob '!dist/**'` 在 `packages/`、`apps/`、`test/` 下零命中（仅 `openspec/changes/archive/` 的历史文档保留旧名）。
- [x] 1.2 `packages/core/src/index.ts` barrel 同步为 `INQUIRY_NO_PREFIX` / `INQUIRY_NO_SUFFIX_LENGTH` / `INQUIRY_NO_SUFFIX_MIN` / `INQUIRY_NO_SUFFIX_MAX`。验证：`tsc -p packages/domain/tsconfig.json --noEmit` 能解析全部四个导入名。

## 2. 生成器重写

- [x] 2.1 `inquiries.service.ts`：新增私有 `buildInquiryNoPrefix(now)`（`{INQUIRY_NO_PREFIX}{UTC YYYYMM}-`），替换 admin `create` 与 `createForCustomer` 内各自硬编码的前缀拼装。验证：`grep -n 'INQ\${' packages/domain/src/inquiry/inquiries/inquiries.service.ts` 零命中。
- [x] 2.2 `nextInquiryNo` 改为单次随机生成（`randomInt(INQUIRY_NO_SUFFIX_MIN, INQUIRY_NO_SUFFIX_MAX + 1)` + `padStart`），签名去掉 `tx`；删除 `pg_advisory_xact_lock` 与 `MAX(regexp_replace(split_part(...)))::int` 整段 SQL。验证：`grep -n 'pg_advisory_xact_lock\|regexp_replace' packages/domain/src/inquiry/inquiries/inquiries.service.ts` 零命中。
- [x] 2.3 `INQUIRY_NO_MAX_ATTEMPTS` 3 → 5，注释写明随机方案下重试是唯一兜底及其量化依据；`writeInSavepoint` 与两处重试循环**保持不动**（保存点仍是 `25P02` 的唯一解法）。验证：「重试耗尽」用例断言 `creates === 5` 通过，且保存点调用序列断言不变。

## 3. 测试

- [x] 3.1 原「nextInquiryNo（编号推导深模块）」describe 重写为「编号生成（不透明随机后缀 · 6 位十进制）」：格式与取值域（200 次抽样）、后缀不重复且不构成 `+1` 递增（100 次抽样）、**生成过程零数据库调用**（替代原 advisory lock 顺序断言——推导机制退休后它必须红）。验证：该 describe 3 个用例全绿。
- [x] 3.2 保存点 describe 适配：事务探针去掉 `$queryRaw`/`$executeRaw`，断言改为「前缀正确 + 格式匹配 + 两次尝试候选值不同 + 保存点成对出现」。验证：`jest packages/domain/src/inquiry/inquiries/inquiries.service.spec.ts` 30/30 通过。
- [x] 3.3 全量单测回归。验证：`NODE_ENV=test jest --ci` → **48 suites / 304 tests 全绿**（基线 306 → 304：推导类 5 个用例被 3 个替代）。

## 4. 契约与决策记录

- [x] 4.1 本变更四件套：`proposal.md`、`design.md`、`specs/inquiry/spec.md`（`REMOVED` 原名 + `ADDED`「询价单编号生成（随机后缀）」）。验证：`openspec validate randomize-inquiry-no-suffix --strict` → valid。
- [x] 4.2 新增 `docs/adr/0018-inquiry-no-opaque-random-suffix.md`：记录"观感而非安全"的动机、被否决的四个替代方案、碰撞量化边界、以及触发条件（月单量逼近 10⁵ 或新增「按单号查询/分享」入口时重开）。验证：文件存在，且 `CONTEXT.md` / 常量注释 / 服务注释三处对 ADR 0018 的引用与之一致。
- [x] 4.3 `CONTEXT.md`：`Inquiry` 词条的编号格式改为随机后缀描述；`pg_advisory_xact_lock` 词条因该锁退休而悬空，改为记其**已退休**的实际去处。验证：两个词条内不再出现 `4-digit` 与 `generateInquiryNo`。

## 5. 验证与收尾

- [x] 5.1 变更文件的 fmt / lint 不劣于基线（本仓棘轮按文件比对，见 `AGENTS.md`）。验证：仅对改动文件跑 `prettier --check` 与 `eslint`，error 数不高于改动前。
- [x] 5.2 四个 workspace typecheck。验证：`tsc -p apps/admin/tsconfig.json --noEmit`、`apps/mall`、`packages/core`、`packages/domain` 逐个 4 次 exit=0。
- [ ] 5.3 `openapi/` 重新导出（4 文件 8 行的 `example: INQ202608-000001` 需更新为随机后缀样例）。**需用户确认**：`pnpm openapi:export` 属本仓「生成物」类操作，且要求先启动两个应用。验证：`grep -rn "INQ202608-000001" openapi/` 零命中。
- [x] 5.4 归档本变更。验证：`openspec archive randomize-inquiry-no-suffix -y` 成功，随后 `openspec validate --specs` 全过。
- [x] 5.5 归档后核对「主规格 = delta」：用 `awk` 取 `openspec/specs/inquiry/spec.md` 中新 Requirement 整块，与 delta 归一化后 `diff` 为空；并确认旧的「询价单编号生成」Requirement 已从主规格移除。验证：`grep -c "### Requirement: 询价单编号生成$" openspec/specs/inquiry/spec.md` = 0。

## 实施记录

**本变更是"实现先行落地"型**：第 1~3 组任务在 `proposal.md` 写成之前就已完成（先是需求评审，达成共识后直接改代码与测试），第 4.1 组的四件套随后补齐，4.2/4.3/5.x 待办。

- 与任务字面的偏离：任务 3.3 原预期"全量单测保持 306"，实际为 304——推导类 5 个用例被 3 个替代，净 −2，属预期内。
- 决策 4（保存点不动）在执行时被显式核对过：`writeInSavepoint` 与两处重试循环的结构、`INQUIRY_NO_SAVEPOINT` 常量、`SAVEPOINT`/`ROLLBACK TO SAVEPOINT` 调用序列均未改动，测试断言原样保留。
- 一处计划外的自我纠正：需求评审中曾以"6 位十进制随机在 1000 单/月有 39% 概率碰撞"否决随机方案，该口径错误（39% 是"整月至少碰撞一次"，而碰撞由重试兜住、不是失败）。改为按"重试是否被上限耗尽"重新推算后，随机方案在本域量级下成立，方案随之改定——量化过程记录在 `design.md` 决策 1。

## 归档记录（2026-09-23）

`openspec archive randomize-inquiry-no-suffix -y` → `Totals: + 1, ~ 0, - 1, → 0`，归档为
`openspec/changes/archive/2026-09-23-randomize-inquiry-no-suffix/`。归档时任务状态 10/16，
`6 incomplete task(s)` 警告符合预期（4.2/4.3 与 5.x 的验证项在归档前刚完成，勾选已回补）。

归档后核对：

- `openspec validate --specs` → **13 passed, 0 failed**。
- 主规格与 delta 的 Requirement 块 `diff` 为空（各 29 行，已归一化尾随空白与空行）。
- 旧 Requirement「询价单编号生成」已从 `openspec/specs/inquiry/spec.md` 移除（`grep -c` 为 0），新 Requirement「询价单编号生成（随机后缀）」落在 `:344`。
- `node scripts/check-docs.mjs` → 44 文件 All passed（新增 ADR 0018 后由 43 增至 44）。
- 归档前已把 `openspec/` 整目录备份到仓库外：`C:\Users\Admin\AppData\Local\Temp\openspec-backup-20260923-095204`（本工作区有「`git rm` 清空所在目录」的前科，故先备份）。

**唯一未完成项：5.3 `openapi/export`** —— 它要求先启动两个应用，且属本仓「生成物」类需确认操作，故留待用户确认后执行。当前 `openapi/` 有 4 文件 8 行仍写着 `example: INQ202608-000001`，与新的随机后缀形态不一致（不影响构建与运行，只影响 Swagger 样例展示）。

门禁实测（本变更）：全量单测 **48 suites / 304 tests 全绿**；四个 workspace `tsc --noEmit` **4/4 exit=0**；lint 棘轮逐文件对比无上升（`inquiries.service.ts` 5→4、`inquiries.service.spec.ts` 213→195、另两个文件持平）。
