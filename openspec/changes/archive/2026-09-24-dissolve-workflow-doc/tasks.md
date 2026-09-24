## 1. 内容搬运

- [x] 1.1 把 `workflow.md` §添加新模块（7 步）追加到 `architecture.md` 末尾为新节「添加新模块的固定步骤」，保留原指针形态（守卫 → 根硬规则、权限码 → `permissions.md`、GuestWrite / OperationLog 条目原样），验证：`wc -l architecture.md` ≤ 100 且新节无与根文件复述的句子 → **通过**（33 → **43 行**；step 4/7 顺带补了指向 `permissions.md` 与路由表的括号指针）

## 2. 删除与路由

- [x] 2.1 删除 `.agents/project/workflow.md`（用 `rm`，不用 `git rm`），验证：文件不存在 → **通过**
- [x] 2.2 根 `AGENTS.md` 路由表删去「工作流与上下文策略」一行，验证：`grep -n "workflow" AGENTS.md` 无命中、`wc -l AGENTS.md` = 166 → **通过**（另发现并修掉第 37 行「上下文策略与阅读顺序见 workflow.md」的复述指针——共 2 处引用，比核查清单多 1）

## 3. 验收

- [x] 3.1 `node scripts/check-docs.mjs` → All passed，验证：exit 0 → **通过**（40 文件）
- [x] 3.2 `openspec validate dissolve-workflow-doc --strict` 通过（skip_specs：零 delta 合法），验证：exit 0 → **通过**
- [x] 3.3 提交（单一关注点），验证：对该笔 `git archive <sha> | tar -x` 后跑 `check-docs.mjs` 仍 All passed → 见提交后记录
- [x] 3.4 `openspec validate --specs`（13 passed）不回退 → 见提交后记录

## 4. 归档

- [x] 4.1 `openspec archive dissolve-workflow-doc`，验证：`openspec list` 无该变更、validate --specs 13 passed、docs:check All passed —— 归档落点 `archive/2026-09-24-dissolve-workflow-doc/`；随后变更 ③ `audit-hard-rules`
