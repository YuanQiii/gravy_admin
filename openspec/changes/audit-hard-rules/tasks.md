## 1. 补规则

- [ ] 1.1 `AGENTS.md`「开发硬规则」的 tsconfig alias 条（L49）追加共享解析事实：workspace 包之间无任何 `package.json` 依赖声明（各包仅 name/version/private），`@gvray/*` 靠各 app tsconfig `paths` + jest `moduleNameMapper`（根 `package.json` 四处）解析；新增跨包 import 改 `paths` / `moduleNameMapper`，不改 `dependencies`，验证：`grep -n "moduleNameMapper" AGENTS.md` 命中且根文件 ≤ 200 行

## 2. 判定落盘

- [ ] 2.1 `reports/agent-constraint-audit-20260924.md` 追加逐条判定表与"3–7 属绿地口径"结论（与 proposal.md 同表），验证：报告含 16 行判定
- [ ] 2.2 审计收尾自检：grep "规则签名"确认新规则全仓无第二处（`known-defects.md` / 各语料篇不得复述），验证：`grep -rn "moduleNameMapper" docs/ .agents/ CONTEXT.md` 仅根文件与事实性引用命中

## 3. 验收

- [ ] 3.1 `node scripts/check-docs.mjs` → All passed，验证：exit 0
- [ ] 3.2 `openspec validate audit-hard-rules --strict` 通过（skip_specs），验证：exit 0
- [ ] 3.3 提交（单一关注点），验证：对该笔 `git archive <sha> | tar -x` 后跑 `check-docs.mjs` 仍 All passed

## 4. 归档

- [ ] 4.1 `openspec archive audit-hard-rules`，验证：`openspec list` 无该变更；本系列（①②③）全部闭环
