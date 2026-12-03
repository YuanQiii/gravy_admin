# 机器约束实施报告（快照）

> **本文是快照，不是规范正文。** 它不定义新条款、不参与条款编号、不计入规范正文行数预算，只按编号引用既有条款。
> 本次实施日期 2026-12-03 ｜ 对应提交（阶段 ①）`11ca32e`、（阶段 ②）`1f4422b` ｜ 工作区起始状态：`main` 分支，无未提交改动
> 同日修复轮次：`SEC-03`（Node 基线统一 + 检查）、`GIT-06`（CODEOWNERS 规则）、知识待确认 3 项

## 1. 适用范围

覆盖 `docs/standards/` 中**可由工具判定**的条款：依赖方向（`ARCH-01`、`ARCH-02`）、文档引用（`DOC-02`、`DOC-03`）、环境变量入库（`SEC-01`）、运行时基线（`SEC-03`）。其余条款（`SEC-02`、`ARCH-07`、`ARCH-08`、`CODE-03`～`CODE-06`、`TEST-03`、`GIT-01`、`GIT-02`）仍由 Agent 指令与人工评审执行，见 §7。

## 2. 实施前的约束能力（现状）

| # | 约束项 | 工具 / 机制 | 执行入口 | 状态 |
| - | ------ | ----------- | -------- | ---- |
| 1 | 四个 workspace 类型检查 | `tsc -p` | CI `verify` | 已跑通，拦截能力未验证（未构造类型错误样本） |
| 2 | 单元测试（4 个 jest project） | jest | CI `verify` | 已跑通，拦截能力未验证 |
| 3 | 格式棘轮 | prettier + 基线比对 | CI `lint-ratchet` | 已接入待验证（未在 PR 上下文运行） |
| 4 | lint 棘轮 | eslint + error 计数 | CI `lint-ratchet` | 已接入待验证 |
| 5 | apps 互引 / 深路径 import | eslint `no-restricted-imports` | CI `lint-ratchet`（仅改动文件） | 已验证生效（字面 specifier）；**相对路径可绕过**，见 §4 |
| 6 | 依赖方向 `core → domain` | 无 | — | 存在但未接入（无规则） |
| 7 | Node 运行时基线一致 | 无 | — | 存在但未接入（四处声明不一致） |

## 3. 新增约束与门禁强度

| 规则 | 条款 | 机制 | 执行位置 | 门禁强度 |
| --- | --- | --- | --- | --- |
| core 不得 import domain | `ARCH-01` | eslint 规则 + 脚本 AST 解析 | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断 |
| apps 互不 import（含相对路径） | `ARCH-02` | 脚本按 TypeScript 解析落点 | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断 |
| 文档链接不得悬空 | `DOC-02` | 脚本遍历 Markdown 链接 | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断 |
| 条款引用必须存在 | `DOC-03` | 脚本比对定义与引用 | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断 |
| 不得新增入库 `.env.*` | `SEC-01` | 脚本比对 `git ls-files` 与基线 | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断（只拦新增） |
| Node 基线四处一致且非 EOL | `SEC-03` | 脚本比对 engines / CI / Dockerfile / README | 本地 CLI、CI `constraints` | 本地门禁 / CI 阻断 |

`AGENTS.md` 与规范正文本身**不计入**机器约束：它们是软性引导，硬规则通过上述检查或人工评审落地。

## 4. 覆盖到的真实缺口

`ARCH-02` 的既有 eslint 规则按 **specifier 文本**匹配 `**/apps/mall/**`。实测：`import 'apps/mall/src/x'` 被拦，`import '../../mall/src/x'` **不被拦**（只报模块解析错误）。新增的 AST 检查把相对 specifier 解析成真实路径，补上了这个缺口。

## 5. 实现与配置位置

| 文件 | 改动 |
| --- | --- |
| `scripts/check-constraints.mjs` | 新增；五项检查的聚合入口，任一失败即非零退出 |
| `eslint.config.mjs` | 新增 `packages/core/**` 的 `no-restricted-imports` 块（位于 `packages/**` 之后，覆盖而非叠加） |
| `package.json` | 新增 `check:constraints` 脚本 |
| `.github/workflows/ci.yml` | 新增 `constraints` job，调用 `pnpm check:constraints` |
| `AGENTS.md` | 硬规则 14 追加该命令（条数不变，编号引用不变） |
| `docs/standards/delivery.md` | `GIT-03` 正文与依据补该命令 |
| `CONTRIBUTING.md` | 「提交前必须通过」补该命令 |

## 6. 验证记录

| # | 检查项 | 命令 | 退出码 | 正常验证 | 违规验证 | 结果 |
| - | ------ | ---- | ------ | -------- | -------- | ---- |
| 1 | 聚合检查 | `pnpm check:constraints` | 0 | 4 项全通过 | — | 通过 |
| 2 | core→domain（脚本） | `node scripts/check-constraints.mjs` + 探针文件 | 1 | — | `[ARCH-01] packages/core/src/__probe_arch.ts → '@gvray/domain'` | 拦截成功，探针已删 |
| 3 | admin→mall 相对路径 | 同上 + 探针 | 1 | — | `[ARCH-02] ... '../../mall/src/app.module'` | 拦截成功，探针已删 |
| 4 | 文档链接 / 环境文件 / 条款引用 | `--root <fixture> --tracked-list <fixture>` | 1 | 真实仓库 18 份 Markdown 通过 | 夹具同时触发 `DOC-02`、`SEC-01`、`DOC-03` 三条 | 三条均拦截 |
| 5 | eslint core→domain | `node node_modules/eslint/bin/eslint.js <探针> -f json` | 非零 | `packages/core/src/index.ts` 仅存基线 error | `ruleId: no-restricted-imports`，消息含 `ARCH-01` | 拦截成功，探针已删 |
| 6 | 类型检查 | `tsc -p <4 个 workspace> --noEmit` | 0 | 四个全 0 | — | 通过 |
| 7 | 单元测试 | `jest --selectProjects core domain`、`admin mall` | 0 | 54 suites / 365 tests 全通过 | — | 通过 |
| 8 | Node 基线 | `node scripts/check-constraints.mjs` | 0 | 7 处声明一致为 22 | 夹具四处均为 20 → `[SEC-03] Node 基线 20 低于受支持下限 22` | 拦截成功 |
| 9 | CI `constraints` job | GitHub Actions run [47055009997](https://github.com/YuanQiii/gravy_admin/actions/runs/47055009997) | success | 三个 job 全绿（typecheck+test / fmt+lint / constraints） | — | 已验证生效（PR #1，commit `2a6eed3`） |
| 10 | 分支 Required Checks | `GET /repos/.../branches/main/protection` | 404 | — | — | 未接入（响应 `Branch not protected`，CI 红不阻止合并） |

## 7. 未自动化的规则

| 条款 | 原因 | 替代手段 | 风险 |
| --- | --- | --- | --- |
| `SEC-02` 生产密钥不得与开发同值 | 需读取 `.env` 明文并逐键比对，属凭据处理 | 人工核对，`SECURITY.md` 记录现状 | 高 |
| `SEC-08` 禁止新增数据转储 | 无法区分「合法迁移脚本」与「转储」 | 人工评审 | 中 |
| `ARCH-07` 软删 / `ARCH-08` 保存点 | 依赖语义判断，静态规则误报率高 | Agent 指令 + 评审 | 高 |
| `CODE-03`～`CODE-06` | 装饰器组合、错误码语义需上下文 | Agent 指令 + 评审 | 中 |
| `TEST-03` 回归用例 | 「能否复现该 bug」无法机械判定 | 评审 | 中 |
| `GIT-01`、`GIT-02` | 提交信息语义 | 评审（可后续加 commitlint） | 低 |

## 8. 存量与收敛

- `.env.*` 入库：9 个，已列为基线（`ENV_BASELINE`），只拦新增；复审条件：凭据迁移完成后删除基线。
- `SEC-02`：现状违规，未进入任何机器检查（见 §7）；密钥轮换需与部署协同，不属本轮。
- `SEC-03`：已统一为 22（engines / CI / 两个 Dockerfile / 三份文档），并纳入脚本检查；镜像构建未复测（本机 Docker daemon 未运行）。
- 首次 PR 运行暴露 lint 棘轮的 6 个 prettier error（来自基线提交 `2861695`），已用 `prettier --write` 修复（`2a6eed3`），未改逻辑与断言。
- `main` 当前**没有分支保护**（`Branch not protected`）：CI 全绿只是可见状态，红灯不会阻止合并。若要把它变成合并门禁，需在仓库设置里启用 required status checks。
- **纯文档 PR 不触发本工作流**：`ci.yml` 的 `paths` 排除了 `**.md`，而 `paths` 按整个 PR 的 diff 判定。PR 里夹带代码改动时照常运行（如 `4af7c8f` 触发了 run 47055959301），只有「整个 PR 全是 Markdown」时三个 job 都不跑——此时 `DOC-02` / `DOC-03` 恰好不执行。修复方向：把 `constraints` 拆成无 `paths` 过滤的独立工作流。
- lint / 格式基线：沿用 CI 现有棘轮，本次未复测数值，以其注释记录为准。

## 9. 维护

- 新增条款：在 `docs/standards/` 定义编号后，于 `scripts/check-constraints.mjs` 增加对应检查；只有「定义 + 检查 + 负向验证」三者齐备才可在报告中写「已验证生效」。
- 基线（`ENV_BASELINE`）只能缩小，不能扩大；扩大需在提交正文说明理由与复审日期。
- 条款编号变更时，`DOC-03` 检查会直接报错，无需人工同步引用表。
