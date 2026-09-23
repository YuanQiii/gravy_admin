# T01 · 询价 CANCELLED 状态机语义

label: `wayfinder:grilling`
status: closed
blocked_by: none

## Question

为询价状态机引入 `cancelled` 时，其完整语义如何定义？

- 哪些**当前状态**允许取消？（仅 `draft`？`draft`+`submitted`？`quoted`/`expired` 是否允许？）
- 谁**有权限**取消？（仅客户本人？后台运营？两者？——客户 cancel 是否等于后台 `updateStatus` 的同一路径，还是两条独立语义）
- 取消后**可否重开**（cancelled → 重开成 draft/submitted）？状态机是否加反向边？
- 客户取消与后台在该询价上的并发操作（如后台正在 `submitted→quoted`）如何互斥/防竞态？
- CANCELLED 是否需要记录取消人/取消原因（时间戳字段）？

现有状态机（`packages/core/src/shared/constants/inquiry.constant.ts`）：
`draft → submitted → quoted → expired`，无反向边。

## Resolution

**本 ticket 的前提已过期**：`cancelled` 状态机不是待定设计——ADR 0014 决策 1 于 **2026-09-10** 已定案并落地（早于本 ticket 写就）。故收口方式为「逐条核对已落地的事实 + 补定两处此前没人定过的语义」，不再重开设计。源活存于本 ticket；map 仅一行要点。

| Question | 定案 | 证据 |
| --- | --- | --- |
| 哪些当前状态允许取消 | `draft` 与 `submitted`；**`quoted` / `expired` 不可取消**（已报价/已过期走售后另行处理），`cancelled` 为终态 | `packages/core/src/shared/constants/inquiry.constant.ts:30-41` |
| 谁有权限取消 | 客户本人（`POST /inquiries/:id/cancel`）与后台运营（`PATCH /inquiry/inquiries/:id/status`）**共用同一个执行接缝** `applyStatusTransition` —— 同一套语义的两个入口，不是两套 | `packages/domain/src/inquiry/inquiries/inquiries.service.ts:483-522`、`525-550`、`639-671` |
| 取消后可否重开 | 否。`cancelled` 无出边，取消不可逆 | `inquiry.constant.ts:40` |
| 并发互斥 | 以 **`expectedStatus` 进 `WHERE` 的条件写**为唯一依据：影响 0 行即 409，且**不写入任何字段**（不得退回"按 `inquiryId` 无条件 update"） | 规格「并发流转只有一个成功」「失效更新不写入任何字段」；`test/inquiry-status-transition.e2e-spec.ts:120-163` |
| 是否记录取消人 | **本次新增决定**：客户路径**显式写 `updatedById = null`**（此前省略该键 → Prisma 保持原值 → 留下一个指向无关后台用户的审计人）；**不新增 `cancelledBy` 列**，触发条件见 ADR 0014 补充决定 | ADR 0014 补充决定 1、2 |
| 是否记录取消原因 | 不记录：无字段、无提出的诉求 | — |
| `cancelled` 与时间戳 | **保留 `submittedAt`** —— 时间戳是事件历史，不是状态镜像；先提交后取消的单据同时具备 `submittedAt` 与 `cancelledAt` 是合法态 | ADR 0014 补充决定 3；`inquiry.constant.ts:54-71` |

顺带修掉的两个文档缺陷：`inquiry.constant.ts` 中「状态与时间戳必须一致」的表述已改准（见上表末行）；`mall-inquiries.controller.ts` 的类级 JSDoc 原写「不暴露状态流转端点（PATCH status 仅后台）」，与同文件的 `submit`/`cancel` 两个端点矛盾，已改写。