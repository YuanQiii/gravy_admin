## Why

`openspec/specs/inquiry/spec.md` 的「询价单创建」Requirement 把 `status` 的**常量值**写成 `draft/submitted/quoted/expired`——**漏了 `cancelled`**。而实现（`packages/core` 的 `INQUIRY_STATUS`）与**同一份规格**的「客户提交与取消权限边界」Requirement 都含 `cancelled`，`## Purpose` 也只写了四态流转。同一份合同自相矛盾：读「创建」一节会以为状态只有 4 个，读「取消」一节又会遇到第 5 个。

## What Changes

- 「询价单创建」Requirement 的 `status` 常量值集合补上 `cancelled`。**非 BREAKING**——这是把规格纠正到与实现及同文件其他 Requirement 一致，不改变任何已实现的行为。
- `## Purpose` 补上 `draft`/`submitted → cancelled` 与"两个终态"的表述。**Purpose 直接编辑主规格**：openspec 的 delta 机制不覆盖 `## Purpose`（其 artifacts 指令明确要求直接改主规格），故这一处不在 delta 里。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `inquiry`: 「询价单创建」Requirement 的 `status` 常量值集合补 `cancelled`（`MODIFIED`，整块承载原 Requirement 的**全部 11 个 Scenario**）。

## Impact

- **仅规格文本**：无代码、无数据、无接口变更。`INQUIRY_STATUS` 早已含 `cancelled`，状态流转矩阵、`update-inquiry-status.dto.ts` 的 `@IsIn(INQUIRY_STATUS_VALUES)` 与响应枚举都早已覆盖 5 态。
- `openapi/` 产物不受影响（`status` 的 Swagger 枚举本就由常量数组生成）。
- 继 2026-09-23 归档的 `randomize-inquiry-no-suffix` 之后，`openspec/specs/inquiry/spec.md` 的本次改动是同一能力内的独立文本修正，两者无冲突（前者改编号 Requirement，本次改创建 Requirement 与 Purpose）。
