# Tasks — align-inquiry-no-max-derivation

> 本变更的**实现侧已在 2026-09-22 的故障修复中先行动作**（线上 500 不能等流程），
> 因此下列任务在提案时即为「已落地 + 已验证」状态；本变更的净新增物是规格订正本身。

## 1. 规格订正（delta）

- [x] 1.1 `openspec/changes/align-inquiry-no-max-derivation/specs/inquiry/spec.md` 的 `## MODIFIED Requirements` 承载原 Requirement 的**全部** Scenario（首单编号 / 并发冲突重试 / 重试耗尽 / 单月超 9999 单不溢出），删除「点名 `parseInt` + 依赖等宽」的前提，改为机制中性 + 显式禁止位宽/排序假设。验证：`openspec validate align-inquiry-no-max-derivation --strict` 通过，且不报 "MODIFIED omits scenario(s)"。
- [x] 1.2 把并发不变量写进 Requirement 正文：**先加锁、再读最大值**，且锁的键是**当月前缀**而非派生出的候选号。验证：正文含这两句，读者不依赖 design.md 也能看出顺序是契约。
- [x] 1.3 把重试改成事务内可实现的表述：补明 PostgreSQL 下失败语句使事务 aborted，重试 SHALL 在保存点之间进行；「最多 3 次」与耗尽后的 `INQUIRY_NO_GENERATION_FAILED` 不变。验证：正文两句都在，且错误码/状态码字样未变。
- [x] 1.4 订正 Scenario「并发冲突重试」的 WHEN（删除"均查询到当月最大序号为 5"这一在"先加锁再读取"下不可达的前提），THEN 只断言可观察结果（`-000006` 与 `-000007`、均不 500）。验证：Scenario 名未变（否则触发校验器冲突），两个编号仍在。
- [x] 1.5 新增 Scenario「同月混存不同位宽的存量编号」：数值最大序号 3 → 生成 `-000004`，不派生出已存在的 `-000003`，不返回 500。验证：与单测「按数值序而非字典序求最大值」用例一一对应。

## 2. 实现对齐（已先行落地）

- [x] 2.1 `nextInquiryNo`：advisory 锁改按 `prefix` 且**移到读取之前**。验证：单测「advisory lock 在读最大值**之前**、按 prefix 加锁」断言调用顺序 `['lock','read']` 且插值为 prefix。
- [x] 2.2 `nextInquiryNo`：最大值改为 SQL 内数值聚合（`MAX(NULLIF(regexp_replace(split_part("inquiryNo",'-',2),'[^0-9]','','g'),'')::int)`），不再依赖等宽假设；`[^0-9]` 过滤使非数字尾段退化为 NULL 而非抛错。验证：单测断言 SQL 含 `MAX(` 与 `::int`、不含 `ORDER BY`。
- [x] 2.3 新增 `writeInSavepoint(tx, write)`；`create` 与 `createForCustomer` 的重试循环改为「保存点内写入 → P2002 则回滚保存点并返回 null → 外层重试」，两处重复的 catch 块随之消失。验证：单测断言 `SAVEPOINT` / `ROLLBACK TO SAVEPOINT` 的调用序列。
- [x] 2.4 顺带修好一处规格偏离：旧循环在第 3 次仍撞 P2002 时 rethrow 裸 Prisma 错误，末尾的 `INQUIRY_NO_GENERATION_FAILED` 是**不可达代码** → 现可达，Scenario「重试耗尽」由"名义满足"变为"实际满足"。验证：单测「重试耗尽」断言 `create` 被调 3 次且抛出 `INQUIRY_NO_GENERATION_FAILED`。
- [x] 2.5 `INQUIRY_NO_SEQ_LENGTH` 的注释去掉"使字典序恒等于数值序"这一已被推翻的前提，改为"只负责格式稳定，不承担排序正确性"，并指回 `nextInquiryNo`。验证：`packages/core/src/shared/constants/inquiry.constant.ts` 注云与实现一致。

## 3. 验证

- [x] 3.1 单测：`jest --selectProjects core domain` **218/218**；本文件 **32/32**（新增 4 条）。
- [x] 3.2 全量单测：`jest --ci` **48 套件 / 306 用例全过**。
- [x] 3.3 类型检查：`tsc -p packages/domain/tsconfig.json --noEmit` 与 `-p packages/core` 均 exit=0。
- [x] 3.4 真实库验证（事务回滚、无残留，行数 3 → 3）：修复前 `INQ202609-0002 → 候选 -000003 → P2002 失败`；修复后 `数值最大值 3 → -000004 → 插入成功`。
- [x] 3.5 门禁棘轮：逐文件与基线比对 —— `inquiries.service.ts` lint error 4 → 4、`inquiry.constant.ts` 2 → 2、`inquiries.service.spec.ts` **182 → 165**；fmt 三个文件基线本就不合规，CI 按设计跳过。新测试改为强类型写法（不用 `any`），故 error 数不升反降。
- [x] 3.6 `docs:check`：43 文件 All passed。

## 4. 归档前核查

- [x] 4.1 `openspec validate align-inquiry-no-max-derivation --strict` 通过。
- [x] 4.2 归档后 `openspec validate --specs` 全过（预期 13 个能力规格，本次不新增能力）。
- [x] 4.3 归档后核对 `openspec/specs/inquiry/spec.md` 的「询价单编号生成」= delta 内容（5 个 Scenario、机制中性正文）。

## 实施记录（2026-09-22）

**偏离任务字面的决策**：

- 任务 2.4 的「不可达代码」是修复过程中的**附带发现**，不在原定范围内。保留修复，因为它把 Scenario「重试耗尽」从名义满足变为实际满足——属于让实现对齐既有规格，不扩大对外行为。
- 任务 1.4 订正了 Scenario 的 WHEN。原计划只改 Requirement 正文（最小改动），但正文改为"先加锁再读取"后，该 Scenario 的 WHEN 立即变为不可达；留着一个前提不可能成立的断言，就是留下一个会腐烂的句子。改后 THEN 的两个编号与"不返回 500"全部保留。
- 数据侧：dev 库两条 4 位历史编号（`INQ202609-0001` / `0002`）已补零为 6 位（`UPDATE 2`，改前导出备份与回滚脚本到仓库外）。**此项不是本变更的要求**（代码已不依赖宽度），属消除"同月混存"状态的一致性动作，经用户确认后执行。

**验证数字**：单测 218/218（本文件 32/32）· 全量 306/306 · tsc exit=0 · lint error 数不升（spec 文件 182 → 165）· 真实库并排对比通过 · `docs:check` 43 文件 All passed。

## 归档记录（2026-09-22）

`openspec archive -y` **无冲突**：`inquiry: update`，Totals `+ 0, ~ 1, - 0, → 0`（只改写 1 条 Requirement，无新增/删除）。
归档为 `changes/archive/2026-09-22-align-inquiry-no-max-derivation`（**archive 共 40**）。
归档前先整目录备份 `openspec/` 到仓库外（本工作区有「`git rm` 会清空所在目录」的前科，而归档含目录移动）；实测本次未触发。

归档后终验：`validate --specs` **13 passed / 0 failed** · `openspec list` → `No active changes found.` ·
主规格 `openspec/specs/inquiry/spec.md` 的「询价单编号生成」= delta 文本（机制中性正文 + 5 个 Scenario）。

**归档时 3 个未勾选任务**（4.1–4.3）即本次归档自身——`-y` 带警告继续，归档后逐条补齐并勾选。
