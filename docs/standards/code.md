# 代码规范（CODE）

> 规范正文。条款编号前缀 `CODE`；条数与编号区间见 [`README.md`](./README.md) 的维护表。
> 建立日期 2026-12-03 ｜ 上游：无 ｜ 下游：`ARCH`（结构约束）、`TEST`（验证方式）

## 适用范围

`apps/admin`、`apps/mall`、`packages/core`、`packages/domain` 下的 TypeScript 源码。不改写既有代码风格；只约束新增与修改。

## 1. 命名与文件组织

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 人工｜执行时机 评审时

**CODE-01｜文件名与目录名使用 kebab-case，类名使用 PascalCase，函数与变量使用 camelCase，模块级常量使用 UPPER_SNAKE_CASE。**
依据：`packages/domain/src/inquiry/inquiries/shipping-address-ownership.ts`（文件名）、`InquiriesService`（类名）、`INQUIRY_NO_PREFIX`（常量）、`packages/core/src/shared/constants/permissions.constant.ts`。

**CODE-02｜应用内按 `src/modules/<域>/<实体>/` 组织控制器；可复用的业务逻辑与 DTO 放在 `packages/domain/src/<域>/`，不复制到应用层。**
依据：`apps/admin/src/modules/inquiry/inquiries/inquiries.controller.ts` 只做透传，`CreateInquiryDto` 与 `InquiriesService` 位于 `packages/domain/src/inquiry/inquiries/`。

## 2. 入参与校验

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具 + Agent｜执行时机 改代码前

**CODE-03｜每个接口入参必须是 DTO 类，字段带 class-validator 装饰器与 `@ApiProperty` / `@ApiPropertyOptional`。**
依据：`packages/domain/src/inquiry/inquiries/dto/create-inquiry.dto.ts`；全局校验在 `packages/core/src/bootstrap/configure-app.ts` 的 `configureApp` 中启用（`whitelist` + `forbidNonWhitelisted` + `transform`）。

## 3. 响应与错误

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前 + 评审时

**CODE-04｜控制器通过 `ResponseUtil` 的 `created` / `updated` / `deleted` / `found` / `paginated` 返回结果，不手写响应体。**
依据：`packages/core/src/shared/utils/response.util.ts`；`apps/admin/src/modules/inquiry/inquiries/inquiries.controller.ts` 的全部方法；`ResponseInterceptor` 在 `apps/admin/src/app.module.ts` 注册为 `APP_INTERCEPTOR`。

**CODE-05｜业务错误以大写下划线错误码字符串作为异常 message，由统一过滤器映射为响应。**
依据：`packages/domain/src/inquiry/inquiries/inquiries.service.ts` 抛 `ConflictException('INQUIRY_INVALID_STATUS_TRANSITION')`；`packages/core/src/core/filters/error-presentation.ts` 负责映射。

**CODE-06｜5xx 响应不得包含堆栈、SQL、内部路径；排查凭响应头 `x-request-id` 关联日志。**
依据：`apps/admin/src/main.ts` 的 Swagger `setDescription`；`packages/core/src/core/filters/http-exception.filter.ts`。

## 4. 日志

> 本节条款：现状 部分存在｜规范属性 沿用现有｜执行方式 Agent｜执行时机 改代码前

**CODE-07｜应用代码使用注入的 pino `Logger` 记录日志；请求级日志由 `RequestLogInterceptor` 统一产生，不手工拼接 request id。**
依据：`packages/core/src/logging/logging.module.ts`（pino 初始化与 redact）、`packages/core/src/logging/request-log.interceptor.ts`。现存例外：`packages/core/src/bootstrap/baseline.ts` 是 CLI 引导脚本，用 `console` 输出进度。

## 5. 时间与金额

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前

**CODE-08｜按自然日过滤时间边界时使用 `startOfDay` / `endOfDay` 并传入 `APP_TZ_SUFFIX`，不手写时区偏移量。**
依据：`packages/core/src/shared/utils/time.util.ts`；`packages/core/src/config/env.validation.ts` 的 `APP_TZ_SUFFIX`。

**CODE-09｜金额以 Prisma `Decimal` 存储与计算，DTO 输出为 number；禁止用浮点数累加金额。**
依据：`prisma/schema.prisma` 的 `Inquiry.totalAmount`（`Decimal @db.Decimal(12, 2)`）；`packages/domain/src/inquiry/inquiries/dto/inquiry-detail-response.dto.ts` 的数值传输约定。

## 6. 注释

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 人工｜执行时机 评审时

**CODE-11｜注释解释「为什么」与取舍，不复述代码在做什么；非常规实现须写明被否决的方案。**
依据：`packages/domain/src/inquiry/inquiries/inquiries.service.ts` 的 `writeInSavepoint` 注释（解释保存点的必要性）、`INQUIRY_NO_MAX_ATTEMPTS` 注释（解释取 5 的概率依据）。

## 7. 依赖与锁文件

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 人工｜执行时机 提交前

**CODE-10｜包管理器只用 pnpm；不手改 `pnpm-lock.yaml`，不混用 npm / yarn / bun。**
依据：`package.json` 的 `packageManager: pnpm@9.15.9`；`CONTRIBUTING.md` 的「开始之前」一节（明确禁止手改锁文件）。
