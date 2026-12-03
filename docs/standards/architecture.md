# 架构规范（ARCH）

> 规范正文。条款编号前缀 `ARCH`；条数与编号区间见 [`README.md`](./README.md) 的维护表。
> 建立日期 2026-12-03 ｜ 上游：`CODE` ｜ 下游：`TEST`、`SEC`

## 适用范围

跨应用、跨包的边界约束，以及数据与契约的变更方式。单文件内部实现细节不在本文范围。

## 1. 依赖方向

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具 + Agent｜执行时机 改代码前 + 评审时

**ARCH-01｜依赖方向只允许 `apps/* → packages/*` 与 `domain → core`；`packages/core` 不得 import `@gvray/domain`。**
依据：`eslint.config.mjs` 的 `no-restricted-imports`（已守 apps 互引、packages→apps、深路径）；`packages/core/src` 全目录无 `@gvray/domain` 引用。`core → domain` 目前无 lint 守卫，属已知缺口。

**ARCH-02｜`apps/admin` 与 `apps/mall` 之间禁止互相 import；共享逻辑下沉到 `packages/core` 或 `packages/domain`。**
依据：`eslint.config.mjs` 中针对 `apps/admin/**` 与 `apps/mall/**` 的两组 `no-restricted-imports` 规则。

**ARCH-03｜跨包引用只经包入口（`@gvray/core`、`@gvray/domain`），禁止 `@gvray/*/src/**` 深路径。**
依据：`eslint.config.mjs` 的深路径禁用规则；`packages/core/src/index.ts` 与 `packages/domain/src/index.ts` 为唯一出口。

## 2. 包解析与模块注册

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前

**ARCH-04｜新增或调整跨包 import 时，修改 `tsconfig` 的 `paths` 与 `package.json` 的 jest `moduleNameMapper`；不得给 workspace 包添加 `dependencies` 声明。**
依据：`packages/core/package.json`、`packages/domain/package.json` 均无 `dependencies` 字段；解析依赖 `apps/admin/tsconfig.json` 的 `paths` 与根 `package.json` 的 `jest.projects[].moduleNameMapper`。

**ARCH-05｜新增应用模块须在对应 `app.module.ts` 的 `imports` 注册；全局拦截器、过滤器、守卫通过 `APP_INTERCEPTOR` / `APP_FILTER` / `APP_GUARD` 注册。**
依据：`apps/admin/src/app.module.ts` 与 `apps/mall/src/app.module.ts` 的 `providers` 段；`apps/mall/src/app.module.ts` 明确不注册 `OperationLogInterceptor` 与 `FeatureFlagGuard`。

## 3. 数据与事务

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前 + 评审时

**ARCH-06｜Schema 变更只经 `pnpm prisma:migrate:dev` 生成迁移并提交；禁止对共享或生产库执行 `prisma db push`。**
依据：`package.json` 的 `prisma:migrate:dev` 与 `db:reset` 脚本；`CONTRIBUTING.md` 的「不要用 `prisma db push`」条款（`db:reset` 仅限本地）。

**ARCH-07｜业务数据删除使用软删：模型带 `deletedAt`，查询显式带 `deletedAt: null`；硬删必须在代码注释中写明理由。**
依据：`prisma/schema.prisma` 的 `Inquiry.deletedAt`；`packages/domain/src/equipment/filters/active-filter.ts` 的 `ACTIVE_FILTER_WHERE`；`packages/domain/src/inquiry/inquiries/inquiries.service.ts` 对 `CustomerAddress` 硬删的注释说明。

**ARCH-08｜事务内捕获唯一约束冲突（P2002）后重试时，重试必须包在保存点内，禁止裸 catch 后直接重试。**
依据：`packages/domain/src/inquiry/inquiries/inquiries.service.ts` 的 `writeInSavepoint` 与 `INQUIRY_NO_SAVEPOINT`；PostgreSQL 在语句失败后进入 aborted 态，后续语句返回 `25P02`。

**ARCH-09｜对外标识使用 `String <实体>Id @unique @default(uuid())`；自增 `Int id` 只作内部主键，不出现在 API 契约。**
依据：`prisma/schema.prisma` 的 `User.userId`、`Inquiry.inquiryId`；`packages/domain/src/inquiry/inquiries/dto/inquiry-response.dto.ts` 暴露的是 `inquiryId`。

## 4. 契约变更

> 本节条款：现状 部分存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前 + 评审时

**ARCH-10｜修改共享 DTO、路由、错误码或状态机前，先用符号名在仓库内定位全部引用点，并同笔更新受影响的测试。**
依据：`packages/domain/src/inquiry/inquiries/inquiries.service.ts` 的 `projectInquiry` 注释（响应映射收敛为单一出口）；`test/inquiry-status-transition.e2e-spec.ts` 覆盖状态流转。

**ARCH-11｜破坏性契约变更（删除字段、改语义、收紧校验）须在提交正文写明影响面与迁移方式。**
依据：`git log` 中 `47937a2`（阻断被引用滤清器类型的变更与删除）与 `f7946ba`（询价明细仅接受活跃滤清器）的提交正文记录了行为变更。
