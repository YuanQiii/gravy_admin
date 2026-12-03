# AGENTS.md

AI 编码助手的项目入口。这里只有两件事：**去哪读**、**哪些规则无条件执行**。详细规范在 `docs/standards/`，业务知识在 `CONTEXT.md`。

## 这个仓库是什么

GVRAY 是滤清器选型与询价（RFQ）平台。pnpm monorepo：`apps/admin`（后台）、`apps/mall`（B2C 纯 API）、`packages/core`（共享内核）、`packages/domain`（业务域）。客户界面在仓库外。无 Order / Cart / Payment。

## 读什么

| 你要做的事 | 先读 |
| --- | --- |
| 写接口、DTO、错误处理 | [`docs/standards/code.md`](docs/standards/code.md) |
| 加模块、跨包引用、改 schema 或事务 | [`docs/standards/architecture.md`](docs/standards/architecture.md) |
| 写测试、修 bug | [`docs/standards/testing.md`](docs/standards/testing.md) |
| 碰环境变量、权限、日志、外部输入 | [`docs/standards/security.md`](docs/standards/security.md) |
| 提交、开 PR、执行不可逆命令 | [`docs/standards/delivery.md`](docs/standards/delivery.md) |
| 写或改文档、规范 | [`docs/standards/documentation.md`](docs/standards/documentation.md) |
| 不知道从哪开始 | [`docs/standards/README.md`](docs/standards/README.md) |
| 想了解项目是什么、业务概念与流程 | [`CONTEXT.md`](CONTEXT.md) |

## 硬规则

**改代码前**

1. 包管理器只用 pnpm；不手改 `pnpm-lock.yaml`，不混用 npm / yarn。（`CODE-10`）
2. 改 schema 只走 `pnpm prisma:migrate:dev`，禁止 `prisma db push`。（`ARCH-06`）
3. 新增跨包引用只改 tsconfig `paths` 与 jest `moduleNameMapper`，不给 workspace 包加 `dependencies`。（`ARCH-04`）
4. `packages/core` 不得 import `@gvray/domain`；`apps` 之间不得互相 import；跨包只走 barrel。（`ARCH-01`、`ARCH-02`、`ARCH-03`）
5. 每个接口入参必须是 DTO + class-validator + `@ApiProperty`。（`CODE-03`）
6. 控制器用 `ResponseUtil` 返回，不手写响应体。（`CODE-04`）
7. 业务错误用大写错误码字符串；5xx 不暴露内部细节。（`CODE-05`、`CODE-06`）
8. 权限码只引用 `PERMISSIONS` 常量，不写字面量。（`SEC-04`）
9. 业务数据删除用软删（`deletedAt`）；硬删必须在注释里写理由。（`ARCH-07`）
10. 事务内 P2002 重试必须包在保存点里，禁止裸 catch 重试。（`ARCH-08`）
11. 发现接口、DTO、错误码要改，先按符号名定位全部引用点再动手。（`ARCH-10`）

**提交前**

12. 新增 `.env.*`、密钥、业务数据转储一律不入库；已有 `.env.*` 是待处理债务，不要照抄。（`SEC-01`、`SEC-08`）
13. 单测与实现同目录 `*.spec.ts`；修 bug 必须附能复现的回归用例。（`TEST-01`、`TEST-03`）
14. 四个 workspace 逐个 `tsc -p <ws>/tsconfig.json --noEmit`，再 `pnpm test` 与 `pnpm check:constraints`。（`GIT-03`）
15. Conventional Commits、中文描述、一个提交只做一件事；执行不可逆命令前先说明影响并取得确认。（`GIT-01`、`GIT-02`、`GIT-07`）

## 硬规则之外

- 规则的完整定义、依据与现状标注在 `docs/standards/`；本文与规范冲突时，以规范正文为准。
- 找不到对应条款时，按「是否符合现有分层与既有写法」判断，并在提交说明里指出缺口，由规范维护者补条款。
