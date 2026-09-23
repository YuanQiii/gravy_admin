## Why

询价单编号的后缀是当月顺序号（`INQ202608-000001`），客户能从自己的单号读出"这是该月第几单"——当月首单客户看到 `-000001`，会以为平台只接了 1 单。这是**观感**问题，不是安全问题：`inquiryNo` 从不用作路由键（所有 `:id` 都是 `inquiryId`）、不跨客户可见、无「按单号查询」入口，枚举它拿不到任何东西（见 ADR 0018）。

同时，这套「读当月最大序号 → +1」机制是 2026-09-22 一次 500 / `25P02` 故障的现场：它需要 advisory 锁、一段解析存量编号的 `regexp_replace/::int` SQL、以及保存点重试三件套，且被证明对「存量位宽不一致」「格式月中变更」这类情况脆弱。为「不可看出第几单」付这些维护成本不划算。

## What Changes

- 编号后缀由「当月顺序号」改为**不透明随机 6 位十进制**（取值域 `[1, 999999]`，排除全零），格式仍为 `INQ{YYYYMM}-{6位}`（如 `INQ202608-481920`）。**BREAKING**——对外可见的编号取值规则变了；存量编号不变、继续有效，两类编号共存于同一前缀下。
- **删除**编号生成中的 `pg_advisory_xact_lock` 与 `MAX(regexp_replace(split_part("inquiryNo",'-',2),'[^0-9]','','g'))::int` 解析 SQL：生成方不再读库、不再加锁，唯一性完全由 `inquiryNo` 的唯一约束承担。
- 唯一约束冲突的重试上限由 3 次提高到 **5 次**（随机后缀的碰撞概率随当月单量线性上升，重试是唯一兜底）；重试**仍 SHALL 在保存点之间进行**——保存点是 `25P02` 的唯一解法，与本变更无关，不动。
- 收口编号常量：`INQUIRY_NO_PREFIX` 成为前缀真值源（不再在服务内硬编码两份）、**删除**从未被消费的 `INQUIRY_NO_FORMAT`（date-fns 风格格式串，而本仓无 date-fns 依赖）、`INQUIRY_NO_SEQ_LENGTH` 更名为 `INQUIRY_NO_SUFFIX_LENGTH`（后缀已不是序号，旧名会误导）。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `inquiry`: 「询价单编号生成」Requirement 整体替换——采用 `REMOVED`（原名）+ `ADDED`（新名「询价单编号生成（随机后缀）」），**不是** `MODIFIED`。理由：原 Requirement 的 5 个 Scenario 里，「单月超 9999 单不溢出」与「同月混存不同位宽的存量编号」在随机方案下**前提已不可达**（不再有"第 10000 张"的推导，也不再解析存量编号），另两个的断言值与前提都要重写；保留原名的 `MODIFIED` 会留下一处"名字与断言相反"的场景，而那正是校验器与后续读者的陷阱。

## Impact

- **代码**：`packages/domain/src/inquiry/inquiries/inquiries.service.ts`（`nextInquiryNo` 重写为单次随机生成、新增 `buildInquiryNoPrefix`、`INQUIRY_NO_MAX_ATTEMPTS` 3→5）、`packages/core/src/shared/constants/inquiry.constant.ts`、`packages/core/src/index.ts`（barrel 导出同步）。admin `create` 与 mall `createForCustomer` 共用同一生成器，改一处生效两处。
- **测试**：`inquiries.service.spec.ts` 编号相关用例重写（推导类 5 个 → 「格式域」「非递增」「不读库不加锁」3 个；保存点重试 2 个保留、断言改写）。`inquiries.service.spec.ts:193` 的 `/^INQ\d{6}-\d{6}$/` 正则继续成立。e2e 无格式断言，实际不受影响。
- **数据**：**无需迁移**。`inquiryNo` 是无界 `TEXT`；因已无任何代码解析后缀，存量顺序号与新随机号共存无副作用。
- **文档 / 产物**：新增 ADR 0018；`CONTEXT.md` 的 `Inquiry` 词条（编号格式）与 `pg_advisory_xact_lock` 词条（该锁退休后词条悬空）需同步；`openapi/` 有 4 文件 8 行的 `example: INQ202608-000001` 需重新导出。
- **依赖**：无新增。用 `node:crypto` 的 `randomInt`（闭区间，避开 `randomBytes % n` 的取模偏置）。
- **量级边界**：期望重试次数 ≈ N²/(2·10⁶)（N = 月单量）——N=10³ 约 0.5 次/月、N=10⁴ 约 50 次/月、N=10⁵ 时逼近重试上限。触发条件与升级路径写入 ADR 0018。
