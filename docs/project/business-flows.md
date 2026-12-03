# 核心业务流程

> 知识文档：记录业务如何流转。规范见 `docs/standards/`。
> 最后核对 2026-12-03 ｜ 事实来源：控制器、领域服务、测试

## 1. 浏览与选型（B2C）

【已实现】客户按「品牌 → 目录 → 设备 → 适配滤清器」浏览，五个只读入口：`/brands`、`/catalogs`、`/filter-types`、`/equipment`、`/filters`（均在 `apps/mall/src/modules/mall/browse`）。

- 可见性统一由 `MALL_OPTS`（`visibility: 'anonymous'`）触发，只返回 `status='enabled'` 且未软删的记录；不可见记录对客户返回 **404 而非 403**，不暴露存在性。
- 设备详情 `GET /equipment/:id` 通过 `EquipmentResponseDto` 返回 `equipmentFilters`，B2C 视角下只含 `enabled` 滤清器；后台视角保留全部状态。
- 浏览滤清器详情会写浏览历史：仅登录客户写、写入脱离响应链（fire-and-forget），失败只记 `record_view_failed` 警告。

## 2. 客户登录（微信）

【已实现】`POST /auth/wechat-login`：小程序 `code` → `wechat-code2session.client.ts` 调微信 `code2session` → 得 `openid` / `unionid` → `wechat-identity.ts` 派生用户名候选（`wx_<openid 后12位>` → `wx_<后24位>` → `wx_<sha1 前8位>`）→ 不存在则建 `Customer`，密码写占位值 `!wx-login:<随机>`（bcrypt 校验必然失败，因此该账号无法走密码登录）。

【已实现】密码登录 `POST /auth/login`、刷新 `POST /auth/refresh`、登出 `POST /auth/logout` 并存。客户 refresh 路径会校验账号可用性；access token TTL 内**不校验**（见 `customer-availability` 政策对象）。

## 3. 询价全流程

【已实现】状态机（`packages/core/src/shared/constants/inquiry.constant.ts`）：

| 当前 | 允许流转 | 谁能做 |
| --- | --- | --- |
| `draft` | `submitted`、`cancelled` | 客户提交 / 客户或后台取消 |
| `submitted` | `quoted`、`cancelled` | 后台报价 / 客户或后台取消 |
| `quoted` | `expired` | 后台置为过期 |
| `expired` | — | 终态 |
| `cancelled` | — | 终态 |

步骤：

1. **建单**：客户 `POST /inquiries`（`createForCustomer`）或后台 `POST /inquiry/inquiries`。事务内取客户快照（姓名/邮箱/电话）、收货地址快照（七字段）、明细行的产品快照（名称/型号/类型），派生金额，生成编号 `INQ<yyyyMM>-<6位随机数>`。初始状态 `draft`。
2. **提交**：客户 `POST /inquiries/:id/submit`（`draft → submitted`），写 `submittedAt`。
3. **报价**：后台 `PATCH /inquiry/inquiries/:id/status`，`status=quoted` 时 DTO 强制要求 `expiresAt`（缺失返回 400 `QUOTED_REQUIRES_EXPIRES_AT`），写 `quotedAt` 与 `expiresAt`，并更新明细单价与小计。
4. **过期**：同样经 `PATCH .../status` 置 `expired`。**没有调度任务**：仓库内无 `@Cron` 或 `ScheduleModule`，到期只通过 `isInquiryExpired` 派生展示态，真正的状态迁移需人工触发。
5. **取消**：`draft` 或 `submitted` → `cancelled`，写 `cancelledAt`；`quoted` / `expired` 不可取消。客户侧流转显式写 `updatedById = null`（表示操作人是客户而非后台用户）。

并发的兜底：状态更新以当前状态为条件写入，流转被并发改变时不写任何字段，返回 409 `INQUIRY_INVALID_STATUS_TRANSITION`。

## 4. 金额派生

【已实现】`InquiryPricingService` 是金额的唯一所有者：明细 `subtotal = quantity × unitPrice`，单据 `totalAmount = Σ subtotal`（求和交给 SQL，避免 JS 浮点误差）。`unitPrice` 为空时 `subtotal` 为 `null`，表示「未报价」，不写 `0`。明细增删改后重算；`totalAmount` 不接受客户端传入。

## 5. 收藏与浏览历史

【已实现】收藏 `POST /favorites`、`GET /favorites`、`DELETE /favorites/:id`；`CustomerFavorite` 对 `(customerId, filterId)` 唯一。历史 `GET /history`，`CustomerHistory` 同样按 `(customerId, filterId)` 唯一并带 `visitedAt`，用于按最近浏览排序。

## 6. 未发现实现的流程

- 【未发现实现】报价之后的下单/支付/发货/物流：仓库内无 Order / Cart / Payment / Shipment 模型与端点（检索范围：`prisma/schema.prisma`、`apps`、`packages`）。
- 【未发现实现】任何通知：无短信、邮件、模板消息、站内信的发送代码（检索范围：全仓 `send` / `notify` / `template` 关键字与依赖清单）。
- 【未发现实现】客户修改已建询价单的明细：客户侧只有创建、提交、取消、查看。
- 【未发现实现】询价过期自动流转（见 §3 第 4 步）。

## 7. 待确认

- 「报价后客户如何得知」的既有约定（推测由仓库外前端轮询或人工通知，未找到代码证据）。
- 微信登录失败时对客户暴露的错误文案与重试策略（`wechat-code2session.client.ts` 只看到异常抛出，未见重试）。
