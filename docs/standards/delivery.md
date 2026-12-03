# Git 与交付规范（GIT）

> 规范正文。条款编号前缀 `GIT`；条数与编号区间见 [`README.md`](./README.md) 的维护表。
> 建立日期 2026-12-03 ｜ 上游：`CODE`、`ARCH`、`TEST`、`SEC` ｜ 下游：无

## 适用范围

分支、提交、提交前检查、PR 与评审。发布与部署流程不在本文范围（见 `docker/` 与 `scripts/docker-deploy.ts`）。

## 1. 提交

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 人工｜执行时机 提交前

**GIT-01｜提交信息使用 Conventional Commits（`feat:` / `fix:` / `refactor:` / `docs:` / `chore:` 等），描述与正文用中文。**
依据：`git log --oneline` 近期提交，如 `98b9105 fix(equipment): 修复热门品牌 SQL 拼接缺空格并补齐回归与维护工具`、`575d719 chore(docs): 删除规范与文档体系并清理悬空引用`；`CONTRIBUTING.md` 的「提交与 PR」一节。

**GIT-02｜一个提交只做一件事；行为变更与其测试、文档改动放在同一个提交。**
依据：`575d719`（删除文档）与 `63f7744`（记录该删除并更新笔记）拆为两笔；`98b9105` 将修复与回归用例放在同一笔。

## 2. 提交前检查

> 本节条款：现状 已存在｜规范属性 沿用现有｜执行方式 工具｜执行时机 提交前

**GIT-03｜提交前逐个 workspace 执行 `tsc -p <workspace>/tsconfig.json --noEmit`（四个），并执行 `pnpm test` 与 `pnpm check:constraints`。**
依据：`.github/workflows/ci.yml` 的 `verify` 与 `constraints` 任务；`package.json` 的 `check:constraints` 脚本；`CONTRIBUTING.md` 的「提交前必须通过」一节（说明裸跑根目录 `tsc` 会因 `@/*` 残留误报 TS2307）。

**GIT-04｜格式与 lint 按棘轮判定：本次改动的文件不得新增问题，新增文件必须完全合规；不要求全仓转绿。**
依据：`.github/workflows/ci.yml` 的 `lint-ratchet` 任务与其中的基线说明（fmt 212 文件 / lint 1718 条为既有基线）。

## 3. PR 与评审

> 本节条款：现状 部分存在｜规范属性 沿用现有｜执行方式 人工｜执行时机 评审时

**GIT-05｜向 `main` 发起的 PR 必须通过 CI 的 `verify` 与 `lint-ratchet` 两个任务后才能合并。**
依据：`.github/workflows/ci.yml` 的 `on.pull_request.branches: [main]` 与两个 job 定义。

**GIT-06｜规范文档与 `AGENTS.md` 的改动须经负责人评审，不得直推 `main`。**
依据：`CONTRIBUTING.md` 的「提交与 PR」一节声明这些文件由 `CODEOWNERS` 把关；`.github/CODEOWNERS` 目前只保留了注释、没有任何规则，**该把关当前未生效**（已知缺口，见整体报告）。

**GIT-07｜执行数据库重置、迁移、批量删除文件或部署等不可逆命令前，先说明影响范围并取得确认。**
依据：`CONTRIBUTING.md` 的「需要先确认再执行的变更」一节；`package.json` 的 `db:reset`、`prisma:migrate:deploy`、`docker:deploy` 脚本。
