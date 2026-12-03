# 系统架构

> 知识文档：记录**实际**架构，不定义规范。规范见 `docs/standards/`。
> 最后核对 2026-12-03 ｜ 事实来源：源码与配置

## 1. 系统边界

GVRAY 是滤清器选型与询价（RFQ）平台的后端。仓库内只有后端，客户界面在仓库外（推断；依据：仓库无前端应用，`apps/mall` 仅暴露 B2C API，并提供微信登录）。

| 应用 | 定位 | 入口 | 默认端口 |
| --- | --- | --- | --- |
| `apps/admin` | 后台管理：系统管理、设备与滤清器维护、询价报价 | `apps/admin/src/main.ts` | 3000 |
| `apps/mall` | B2C API：浏览选型、客户询价、收藏与浏览历史 | `apps/mall/src/main.ts` | 3000（同时启动需 `PORT=3001`） |

两个应用共用 `prisma/schema.prisma` 与同一套基础设施（推断；依据：仓库只有一份 schema，`.env.development` 注释「Prisma CLI 从 `.env` 读取，NestJS 运行时 fallback 到 `.env`」，已提交的 `.env.*` 中不含 `DATABASE_URL`）。

## 2. 分层与依赖

```
apps/admin/*  apps/mall/*        控制器、应用装配、端特定配置
        │            │
        └────┬───────┘
             ▼
packages/domain                 业务服务、DTO、领域不变量（providers-only）
             │
             ▼
packages/core                   共享内核：引导、鉴权、过滤器、拦截器、Prisma、Redis、日志
```

- 依赖方向 `apps → domain → core`；`core` 不引用 `domain`（`packages/core/src` 无 `@gvray/domain` 引用）。
- 包之间不声明 `dependencies`，解析靠各 `tsconfig.json` 的 `paths` 与根 `package.json` 的 jest `moduleNameMapper`。
- `domain` 是纯 providers 包：所有控制器在 `apps` 侧，业务服务在 `domain` 侧（依据：`packages/domain/src` 下无 `*.controller.ts`）。

## 3. 模块清单

**后台（`apps/admin/src/modules`）**

| 模块 | 职责 |
| --- | --- |
| `system` | 用户 / 角色 / 权限 / 菜单 / 部门 / 岗位 / 字典 / 配置 / 日志 / 在线用户 / 监控 / 通知 |
| `equipment` | 设备品牌、设备目录、滤清器类型、设备档案、滤清器、适配关系 |
| `inquiry` | 询价单与明细行（含报价与状态流转） |
| `customers` / `addresses` | 客户档案、客户收货地址 |
| `auth` / `profile` / `dashboard` | 登录、个人中心、仪表盘 |

**B2C（`apps/mall/src/modules`）**

| 模块 | 职责 |
| --- | --- |
| `mall/browse` | 品牌 / 目录 / 类型 / 设备 / 滤清器只读浏览 |
| `mall/inquiries` | 客户创建、提交、取消、查看自己的询价 |
| `mall/addresses` | 客户收货地址 |
| `customer-auth` | 密码登录、微信登录、刷新、登出 |
| `customer-activity` | 收藏与浏览历史 |
| `core/customer-availability` | 「access token TTL 内是否校验客户可用性」的政策对象（当前为不校验） |

## 4. 请求链路

`main.ts` 启动 → `configureApp` 统一引导（pino 接管日志、`trust proxy`、CORS、全局管道 `EmptyStringTransformPipe` → `ValidationPipe`）→ 全局拦截器（`RequestLogInterceptor` → `ResponseInterceptor` → `OperationLogInterceptor`，仅 admin 注册）→ 全局过滤器 `HttpExceptionFilter` → 控制器级 `AccessGuard` → 控制器 → 领域服务 → Prisma。

- 后台鉴权：JWT access / refresh + RBAC，`AccessGuard` 读 `@RequirePermissions` 元数据；全局还有 `FeatureFlagGuard` 与 `ThrottlerGuard`。
- 客户鉴权：`CustomerJwtGuard` / `OptionalCustomerGuard`；`mall` **不注册** `OperationLogInterceptor` 与 `FeatureFlagGuard`（依据：`apps/mall/src/app.module.ts` 注释与 providers）。
- 统一响应与错误映射由 shared kernel 完成，控制器只返回业务数据。

## 5. 基础设施与部署

- 数据库：PostgreSQL，Prisma 6（31 个 model，迁移在 `prisma/migrations`）。
- 缓存/会话：Redis（`packages/core/src/redis`：`RedisService`、`CacheService`、分布式锁、在线用户）。
- 日志：pino，生产单行 JSON、开发 pretty；请求关联 ID 由 `request-id.middleware.ts` 写入。
- 部署：`Dockerfile`（admin）与 `Dockerfile.mall` 两套多阶段构建，`docker-compose*.yml` 分 dev / test / observability / 生产。

## 6. 待确认

- 客户前端的具体形态与调用方式（仓库外，未取得代码）。
- `apps/admin` 与 `apps/mall` 在部署上是否始终同一数据库实例、是否有读写分离（未找到相关配置）。
