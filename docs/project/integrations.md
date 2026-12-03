# 外部集成

> 知识文档：记录系统如何与外部资源交互。规范见 `docs/standards/`。
> 最后核对 2026-12-03 ｜ 事实来源：客户端实现、配置项、模块注册

## 1. 微信小程序登录

【已实现】`apps/mall/src/modules/customer-auth/wechat-code2session.client.ts`

| 项 | 事实 |
| --- | --- |
| 接口 | `https://api.weixin.qq.com/sns/jscode2session`（可用 `wechat.endpoint` 覆盖，便于测试） |
| 入参 | `appid`、`secret`、`js_code`、`grant_type=authorization_code`，来自 `WECHAT_APPID` / `WECHAT_SECRET` |
| 超时 | 5000ms，Node 内置 `fetch`，零额外依赖 |
| 消费字段 | 只消费 `openid`；`session_key` **不落库、不使用** |
| 失败处理 | `errcode != 0` 或缺失 `openid` → 统一 `UnauthorizedException`，对外不泄露微信 errcode / errmsg |

换取成功后由 `wechat-identity.ts` 派生用户名（三级候选）并建号，详见 `business-flows.md` §2。

## 2. Redis

【已实现】`packages/core/src/redis`：`RedisService`（连接与基础命令）、`CacheService`（JSON 缓存 + `scanIterator` 批量失效）、分布式锁、`RedisUnavailableError`。

| 消费方 | 用途 |
| --- | --- |
| `apps/admin/src/modules/auth/auth.service.ts` | 登录会话 / 在线状态 |
| `system/online-users` | 在线用户列表 |
| `system/permissions` / `roles` / `users` / `configs` / `dictionaries` | 权限扫描结果与业务数据缓存 |
| `system/monitor/cache-monitor.service.ts` | 缓存监控指标 |

配置项：`REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` / `REDIS_DB`（默认 `localhost:6379`、DB 0）。

## 3. PostgreSQL

【已实现】Prisma 6 单 schema，连接串来自 `DATABASE_URL`（未入库的 `.env`）。两个应用共用同一 schema；迁移走 `prisma migrate`。

## 4. 注意：限流不在 Redis

`ThrottlerModule` 使用默认内存 store（`apps/admin/src/app.module.ts` 注释：「单机内存 store 过渡版，多实例下生效配额为 N×1000」）。多实例部署时限流配额按实例数放大（推断；依据：同上注释）。

## 5. 待确认

- 微信 `unionid` 的写入路径：`Customer.unionid` 存在且唯一，微信登录接口只返回并消费 `openid`；`unionid` 由后台客户管理写入（依据：`apps/admin/src/modules/customers/customers.service.ts` 的 `CUSTOMER_UNIONID` 与创建/更新分支），其业务用途（跨应用识别？）未找到说明。
- 微信接口不可用时是否有降级或重试（当前实现超时即抛错，未见重试）。
- Redis 不可用时各消费方的降级行为（只有 `RedisUnavailableError` 类型，未见统一降级策略）。
