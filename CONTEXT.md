# CONTEXT

GVRAY 是滤清器选型与询价（RFQ）平台的后端。客户按「设备 → 适配滤清器」找到型号并提交询价，后台完成报价。仓库内只有后端与后台；客户界面在仓库外（推断；依据：无前端应用，B2C 侧提供微信登录接口）。

- **要解决的问题**：让客户不必查手册就能确认某台设备用哪款滤清器，并把选型结果直接变成可报价的询价单。
- **当前范围**：选型、询价、报价。**没有**订单、购物车、支付、发货（见 `business-flows.md` §6）。
- **技术栈**：NestJS 11、Prisma 6、PostgreSQL、Redis、pino、TypeScript 5；pnpm monorepo。

## 两个应用

| 应用 | 面向谁 | 做什么 |
| --- | --- | --- |
| `apps/admin` | 内部员工 | 系统管理（RBAC / 组织 / 字典 / 日志）、设备与滤清器维护、询价报价 |
| `apps/mall` | 终端客户 | 浏览选型、创建与提交询价、收藏、浏览历史、收货地址、微信登录 |

## 核心概念

- **设备（Equipment）与滤清器（Filter）是多对多**，中间表 `EquipmentFilter` 就是「适配矩阵」；解除适配是软删，不是删行。
- **两套身份**：后台 `User` 与 B2C `Customer` 不共享表、不共享 token；询价单同时记录操作人（User）与归属客户（Customer）。
- **询价单**走 `draft → submitted → quoted → expired`，`draft|submitted → cancelled` 为另一条终态路径；报价必须带有效期。
- **快照**：客户联系方式、收货地址、产品名称/型号/类型在创建时冻结；金额由服务端派生，`null` 表示未报价。
- **可见性**：B2C 只能看到 `enabled` 且未软删的记录，看不到时返回 404，不暴露存在性。

## 关键路径

```
apps/admin/src/modules/       后台模块（system / equipment / inquiry / customers / addresses）
apps/mall/src/modules/        B2C 模块（mall/browse、mall/inquiries、customer-auth、customer-activity）
packages/domain/src/          业务服务与 DTO（equipment / inquiry / customer-addresses）
packages/core/src/            共享内核（bootstrap / core / prisma / redis / logging / shared）
prisma/schema.prisma          31 个模型，单一 schema
docs/standards/               工程规范（应该怎么做）
docs/project/                 项目知识（实际是什么）
```

## 知识文档索引

| 文档 | 回答的问题 |
| --- | --- |
| [`project/architecture.md`](docs/project/architecture.md) | 系统如何分层、模块如何依赖、请求怎么走、怎么部署 |
| [`project/domain-model.md`](docs/project/domain-model.md) | 有哪些业务概念、什么关系、哪些不变量不能破 |
| [`project/business-flows.md`](docs/project/business-flows.md) | 浏览选型、登录、询价、报价、收藏各自怎么流转 |
| [`project/data-model.md`](docs/project/data-model.md) | 31 张表怎么分组、有哪些约束与快照 |
| [`project/integrations.md`](docs/project/integrations.md) | 微信登录、Redis、PostgreSQL 怎么接 |

工程规范入口：[`docs/standards/README.md`](docs/standards/README.md)；Agent 硬规则：[`AGENTS.md`](AGENTS.md)。

## 已知限制

- 报价之后没有出口：客户无法下单，系统不发任何通知（无短信/邮件/模板消息）。
- 询价过期没有调度：`expiresAt` 只用于派生展示态，状态迁移需人工触发。
- 客户不能修改已创建的询价明细，只能新建或取消。
- 仓库内有 9 个 `.env.*` 与 17MB 数据 dump 已入库；三处生产 `JWT_SECRET` 与开发环境同值（详见 `SECURITY.md` 与 `docs/standards/security.md` 的 `SEC-01`～`SEC-03`）。

## 维护信息

| 文档 | 建立 | 最后核对 |
| --- | --- | --- |
| `CONTEXT.md` | 2026-12-03 | 2026-12-03 |
| `project/architecture.md` | 2026-12-03 | 2026-12-03 |
| `project/domain-model.md` | 2026-12-03 | 2026-12-03 |
| `project/business-flows.md` | 2026-12-03 | 2026-12-03 |
| `project/data-model.md` | 2026-12-03 | 2026-12-03 |
| `project/integrations.md` | 2026-12-03 | 2026-12-03 |

复核触发：新增或删除业务领域、状态机变化、数据表增删、外部服务替换、应用边界调整。各文档的「待确认」小节在取得证据后应转为事实并移除条目。
