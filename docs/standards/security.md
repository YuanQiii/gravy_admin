# 安全规范（SEC）

> 规范正文。条款编号前缀 `SEC`；条数与编号区间见 [`README.md`](./README.md) 的维护表。
> 建立日期 2026-12-03 ｜ 上游：`ARCH` ｜ 下游：`GIT`（提交前检查）

## 适用范围

凭据与环境变量、运行时基线、访问控制、日志脱敏、仓库内的数据文件。本文记录**应该怎样**；`SECURITY.md` 记录**当前实际存在什么**，两者不互相替代。

## 1. 凭据与运行时

> 本节条款：现状 违反｜规范属性 新增建议｜执行方式 人工 + 评审｜执行时机 提交前 + 评审时

**SEC-01｜禁止新增入库 `.env.*` 文件；`.env.example` 是唯一例外，且其中只允许占位值。**
依据：`git ls-files` 显示 `.env.development`、`.env.production`、`.env.test` 在根目录与 `apps/admin`、`apps/mall` 各一份，共 9 个；`.env.example` 的 `JWT_SECRET=your-super-secret-key` 为占位值。

**SEC-02｜生产环境的密钥不得与开发环境同值。**
依据：三处 `.env.production` 的 `JWT_SECRET` 与同目录 `.env.development` 逐字节相同（`md5sum` 比对一致）；`SECURITY.md` 的「生产 JWT 密钥与开发环境未分离」一节。

### 1.1 运行时基线

> 本节条款：现状 已存在｜规范属性 新增建议｜执行方式 工具 + 人工｜执行时机 提交前 + 评审时

**SEC-03｜Node.js 基线在 `engines`、CI、`Dockerfile`、文档四类来源中同值，且处于官方支持期（本项目定为 22）。**
依据：`Dockerfile` 与 `Dockerfile.mall` 的 `ARG NODE_VERSION=22`；`.github/workflows/ci.yml` 的 `node-version: 22`；`package.json` 的 `engines.node`；`README.md` / `README.zh-CN.md` / `CONTRIBUTING.md` 的 `Node.js >= 22`。Node.js 20 已于 2026-04-30 结束支持（nodejs.org 发布计划，检索日 2026-12-03），故下限取 22。检查入口：`pnpm check:constraints` 的 Node 基线项。

## 2. 访问控制

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 Agent + 人工｜执行时机 改代码前 + 评审时

**SEC-04｜权限码只经 `packages/core/src/shared/constants/permissions.constant.ts` 的常量引用，禁止在装饰器中写字符串字面量。**
依据：`INQUIRY_PERMISSIONS` 定义于该常量文件并由 `packages/core/src/index.ts` 导出；`apps/admin/src/modules/inquiry/inquiries/inquiries.controller.ts` 全部使用 `INQUIRY_PERMISSIONS.*`，全仓无 `@RequirePermissions('...')` 字面量。

**SEC-05｜受保护端点在控制器上声明 `@UseGuards(AccessGuard)` 并为每个方法标注 `@RequirePermissions`；无需登录的端点必须显式 `@Public`。**
依据：`apps/admin/src/modules/inquiry/inquiries/inquiries.controller.ts` 的类级 `@UseGuards(AccessGuard)` 与逐方法 `@RequirePermissions`；`packages/core/src/core/decorators/public.decorator.ts`。

**SEC-06｜公开端点必须带 `@Throttle` 限流；不得以移除限流来通过测试或提升吞吐。**
依据：`apps/admin/src/app.module.ts` 的 `ThrottlerModule.forRoot`（全局 1000 req/min）；同文件注释说明 `@Public` + `@Throttle` 收紧到 60 req/min；`apps/mall/src/app.module.ts` 的同类声明。

## 3. 敏感数据

> 本节条款：现状 部分存在｜规范属性 沿用现有 + 新增建议｜执行方式 Agent + 人工｜执行时机 改代码前

**SEC-07｜响应与日志不得输出密码、token、secret、验证码；新增敏感字段时同步登记到 `OPLOG_MASK_FIELDS` 或 `LOG_REDACT`。**
依据：`packages/core/src/config/env.validation.ts` 的 `OPLOG_MASK_FIELDS` 默认值；`packages/core/src/logging/logging.module.ts` 的 pino `redact` 配置；`.env.example` 的 `LOG_REDACT`。

**SEC-08｜禁止新增业务数据转储、备份或大体积样本入库；`prisma/scripts/` 下已有的一次性迁移产物冻结，不再扩充。**
依据：`prisma/scripts/migrate_af_eqm_to_gvray.sql`（约 17MB，已入库）；`.dockerignore` 与 `.gitignore` 的 `prisma/backups/` 排除规则。

## 4. 网络边界

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具 + Agent｜执行时机 改代码前

**SEC-09｜客户端 IP 只经 `ExpressClientIpResolver` 解析，禁止直接读 `x-forwarded-for` 等请求头。**
依据：`packages/core/src/core/client-ip.resolver.ts`（`ExpressClientIpResolver`、`resolveTrustProxy`）；`packages/core/src/bootstrap/configure-app.ts` 的 `trust proxy` 设置与其注释。
