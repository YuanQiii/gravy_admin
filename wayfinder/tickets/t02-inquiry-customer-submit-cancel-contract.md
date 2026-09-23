# T02 · 询价客户提交/取消端点契约

label: `wayfinder:grilling`
status: closed
blocked_by: T01

## Question

`mall-inquiries.controller.ts` 仅暴露 create/list/detail，客户侧按下述方向需要提交与取消，REST 契约如何定？

- 端点形态：`POST /inquiries/:id/submit`、`POST /inquiries/:id/cancel`？还是 PATCH `/inquiries/:id/status`？
- 由 `@CurrentCustomer()` 强制归属：非本人询价 404，与现有 `findOneForCustomer` 一致。
- 幂等：重复 submit/cancel 是否幂等（政治地 409 / 静默返回）？
- 与后台 `updateStatus` 的一致性：客户 submit 复用 `INQUIRY_STATUS_TRANSITIONS` + `isValidStatusTransition` 还是独立守卫？客户 cancel 是否清理 `submittedAt/quotedAt` 字段？
- request/response DTO 与 Swagger 描述（中文），`ResponseUtil.created/success` 包装。

依赖 T01 先定 CANCELLED 状态机边界。

## Resolution

**本 ticket 的 Question 前提有误**：它写「`mall-inquiries.controller.ts` 仅暴露 create/list/detail」，但该文件在 ADR 0014 决策 1 落地时（2026-09-10）就已有 `POST /inquiries/:id/submit` 与 `POST /inquiries/:id/cancel`。合同早已由「实现 + 主规格」固定，故收口为逐条核对，不重开设计。

| Question | 定案 | 证据 |
| --- | --- | --- |
| 端点形态 | **两个动词端点** `POST /inquiries/:id/submit`、`POST /inquiries/:id/cancel`，不用客户侧 `PATCH :id/status`。理由：客户**只有**这两件事可做，用动词把「客户不能设 `quoted`/`expired`/金额」表达在路由形状里；`PATCH status` 仍只存在于后台且受权限码保护 | `apps/mall/src/modules/mall/inquiries/mall-inquiries.controller.ts:62-108`；规格「客户不能报价或过期」 |
| 归属强制 | `@CurrentCustomer()` 注入身份，`transitionForCustomer` 先按 `inquiryId + customerId` 前置读取；非本人/已软删 → **404**（不泄露存在性），并作为接缝的失败归因 scope | `inquiries.service.ts:525-550` |
| 幂等 | **不幂等，显式 409**（`INQUIRY_INVALID_STATUS_TRANSITION`）：重复 submit、重复 cancel、取消已 `quoted` 的单据一律 409，且**不写入任何字段**。选 409 而非静默返回：静默会把"我这次没成功"与"之前已经成功了"混成一个结果，把并发下的真实原因藏起来 | 规格「重复提交被拒」；`inquiries.service.spec.ts:482-490`、`:527-533` |
| 与后台 `updateStatus` 的一致性 | **复用同一份真值**（`INQUIRY_STATUS_TRANSITIONS` + `isValidStatusTransition`）与**同一个执行接缝**（`applyStatusTransition`），客户路径只是多一层所有权 `scope`；客户 cancel **不清空** `submittedAt`（见 T01 / ADR 0014 补充决定 3）。客户路径显式写 `updatedById = null` | `inquiries.service.ts:483-522`；ADR 0014 补充决定 1 |
| DTO / Swagger / 包装 | 无请求体（流转由路由动词决定），故无入参 DTO；Swagger 中文摘要 + 409 说明；响应统一 `ResponseUtil.updated` | `mall-inquiries.controller.ts:85-108` |