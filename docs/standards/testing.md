# 测试规范（TEST）

> 规范正文。条款编号前缀 `TEST`；条数与编号区间见 [`README.md`](./README.md) 的维护表。
> 建立日期 2026-12-03 ｜ 上游：`CODE`、`ARCH` ｜ 下游：`GIT`（提交前检查）

## 适用范围

单元测试、集成测试与 e2e 测试的组织与提交要求。不规定具体断言库或测试写法。

## 1. 文件组织

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具 + 人工｜执行时机 改代码前

**TEST-01｜单元测试与被测实现同目录，命名为 `<被测文件名>.spec.ts`。**
依据：仓库内 54 个 `*.spec.ts` 均为同目录布局，例如 `packages/domain/src/inquiry/inquiries/inquiries.service.spec.ts`、`packages/core/src/core/guards/access.guard.spec.ts`。

**TEST-02｜跨应用或跨端流程测试放在 `test/` 下，命名为 `*.e2e-spec.ts`，使用 `test/jest-e2e.json`。**
依据：`test/` 下 8 个 `*.e2e-spec.ts`；`package.json` 的 `test:e2e` 脚本指向 `test/jest-e2e.json`。

## 2. 覆盖要求

> 本节条款：现状 部分存在｜规范属性 沿用现有 + 新增建议｜执行方式 Agent + 人工｜执行时机 改代码前 + 评审时

**TEST-03｜修复缺陷的提交必须包含一个在修复前会失败、修复后通过的回归用例。**
依据：`98b9105` 的提交正文写明「补齐回归」；`packages/domain/src/inquiry/inquiries/dto/update-inquiry-status.dto.spec.ts` 以用例名标注错误码 `QUOTED_REQUIRES_EXPIRES_AT`。

**TEST-04｜测试不得依赖真实外部服务；需要数据库或 Redis 时使用 `docker-compose.test.yml` 提供的 harness。**
依据：`package.json` 的 `test:harness:up` / `test:harness:down`；`docker-compose.test.yml`；`test/equipment-db.e2e-spec.ts`。

## 3. 提交前验证

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具｜执行时机 提交前

**TEST-05｜提交前执行 `pnpm test`，四个 workspace 的 jest project（core / domain / admin / mall）全部通过。**
依据：根 `package.json` 的 `jest.projects` 定义四个 project；`.github/workflows/ci.yml` 的 `verify` 任务执行 `pnpm test -- --ci`。
