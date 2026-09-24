## Why

技能（`agent-constraint-docs`）口径"硬规则 3–7、违反即静默灾难"与本仓 16 条的差距，经盲测与六维审计修正后结论是：**数量差异源于证据面，不是冗余**——本仓多出的规则全部来自代码级不变量（数据泄露 / 鉴权绕过 / 审计正确性 / 依赖方向），scan 不可见但逐条可指 `file:line`。本变更把逐条判定落成记录，并补上审计发现的唯一缺口。

## What Changes

- **逐条判定**：16 条硬规则全部保留（0 下沉 0 删除），判定表见下；每条标注证据强度（DIRECT / OBSERVED）与灾难性。
- **新增 1 条硬规则**（16 → 17）：workspace 包之间**没有任何 `package.json` 依赖声明**——`@gvray/*` 共享靠各 app tsconfig 的 `paths` + jest `moduleNameMapper`（根 `package.json` 四处）；**新增跨包 import 改 `paths` / `moduleNameMapper`，不改 `dependencies`**。来源：技能扫描器报"0 条依赖边"后人工核实（`apps/admin/package.json` 仅 name/version/private；tsconfig `paths` 与 jest mapper 均已定位）。
- 判定过程与逐条依据同步进 `reports/agent-constraint-audit-20260924.md`。

## 逐条判定表（16 条）

| 规则（缩写） | 证据强度 | 违反后果 | 判定 |
| --- | --- | --- | --- |
| 先定位模块再读 / 不要整仓读取 / 源码为准 | DIRECT（根文件自身约定） | 上下文爆炸 / 假事实 | 保留 |
| 只用 pnpm + 锁文件不漂移 | DIRECT（`packageManager` + CI frozen-lockfile） | CI 安装失败 / 锁文件腐化 | 保留 |
| Controller 只做路由鉴权 DTO Swagger | OBSERVED（分层一致，无 lint） | 结构漂移 | 保留（1 行，每编码任务必读） |
| ResponseInterceptor 包装 / ResponseUtil / 分页结构 | DIRECT（全局拦截器） | 前端契约破坏 | 保留 |
| 禁未过滤 Prisma / 敏感字段 / 自增 id（未机器强制） | OBSERVED + 显式标注 | **数据泄露** | 保留（标注须留根文件——规格钉住） |
| 权限码用常量不硬编码（未机器强制） | OBSERVED + 显式标注 | 权限体系失配 | 保留（同上） |
| tsconfig alias + 依赖方向 DAG | DIRECT（eslint 探针实测）+ 部分无守卫 | 循环依赖 / 构建断裂 | 保留，**并补共享解析事实**（见上） |
| 不要顺手清理 `any` | DIRECT（tsconfig / eslint 有意配置） | 反漂移规则失效 | 保留 |
| AccessGuard 顺序不变量 | DIRECT（`access.guard.spec.ts` 测试名即断言） | **鉴权绕过** | 保留 |
| `@CurrentUser` / `@CurrentCustomer` / `@NoOperationLog` | OBSERVED | 身份错配 / 审计缺失 | 保留 |
| 日志与审计三条不变量 | DIRECT（拦截器挂载点） | 审计静默缺失 | 保留 |
| 生产禁 `db push` / fail-closed | DIRECT（容器入口脚本） | schema 漂移 | 保留 |
| 需确认清单 | DIRECT（清单即契约） | 不可逆操作误执行 | 保留 |
| 断言前先 grep 验证 | 流程规则 | 假事实进入文档/代码 | 保留 |
| 错误英文 / Swagger 中文 | OBSERVED（全仓一致） | 风格漂移 | 保留（1 行） |
| conventional commits 中文 | OBSERVED（历史提交全量一致） | 提交历史漂移 | 保留 |

**结论**："3–7"是绿地口径；本仓域（数据泄露 / 鉴权绕过 / 审计正确性）天然多静默灾难，**数量上限让位于逐条判定**（与盲测报告发现 2 一致，实证已写进技能 `references/brownfield.md`）。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无 —— 不触及 `constraint-docs` 钉住的任何措辞（行数红线：166 + 5 ≈ 171 ≤ 200；"未机器强制"标注留在根文件，符合规格 Scenario），故 `skip_specs: true`。

## Impact

- 根 `AGENTS.md`：共享解析事实**并入既有 tsconfig alias 条目内**（不新增行，行数保持 166，≤200 ✅）；`reports/` 审计报告补判定记录（gitignored）。
- 零删减、零搬运——本变更与 ①② 不同，是**纯增补**。
- 验收入口：`pnpm docs:check`。
