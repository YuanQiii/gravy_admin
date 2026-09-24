## 1. 搬运（纯移动，结论一字不改）

- [x] 1.1 把 `AGENTS.md`「已知缺陷与待确认」整节（165–200 行：标题、定位引言、2 条已修、7 条待确认）搬运为 `.agents/project/known-defects.md`，顶部加一行定位（"状态描述的唯一家，规格钉住"），验证：`ls .agents/project/known-defects.md` 存在且内容条数与原节一致（2 已修 + 7 待确认） → **通过**（新文件 36 行；搬运时"上表 typecheck"措辞顺带改为"Gate 表 typecheck"——原指代随搬家失效）
- [x] 1.2 修正搬运后的 3 条相对链接深度（`docs/experience/pitfalls.md` → `../../docs/experience/pitfalls.md`；`.agents/project/database.md` → `database.md`；`docs/adr/0019-*.md` → `../../docs/adr/0019-*.md`），验证：`grep -o '](\.\./[^)]*)' .agents/project/known-defects.md` 的目标逐条 `ls` 存在 → **通过**

## 2. 根文件与指针同步

- [x] 2.1 `AGENTS.md`：删除整节，文末加一行指针（"状态描述的唯一家 → `known-defects.md`"），并在「按需阅读与同步更新」表加路由行（触发：复现异常 / 排查 / 改任何模块前），验证：`grep -n "已知缺陷" AGENTS.md` 只剩指针行、行数 ≤ 200 且 < 180 → **通过**（200 → **167 行**，腾出 33 行余量）
- [x] 2.2 `.agents/project/architecture.md`、`.agents/project/database.md` 的"见 AGENTS.md「已知缺陷与待确认」"改为"见 `known-defects.md`"，验证：`grep -rn "已知缺陷与待确认" .agents/project/` 无残留 → **通过**（仅 known-defects.md 自身标题命中）
- [x] 2.3 `docs/experience/pitfalls.md` 与 `CONTEXT.md` 的 `Permission-cache invalidation` 词条指针同步，验证：`grep -rn "已知缺陷" docs/ CONTEXT.md` 全部指向新家 → **通过**

## 3. 验收

- [x] 3.1 `node scripts/check-docs.mjs` → All passed，验证：exit 0 → **通过**（40 文件 All passed）
- [x] 3.2 `openspec validate sink-known-defects --strict` 通过，验证：两个 MODIFIED Requirement 均携带原全部 Scenario → **通过**（首轮被校验器抓出漏带「无机器强制的规则被标注」，补齐后 valid）
- [x] 3.3 提交（单一关注点：状态家迁移 + 指针同步 + spec 同笔），验证：对该笔 `git archive <sha> | tar -x` 后跑 `check-docs.mjs` 仍 All passed → 见提交后记录
- [x] 3.4 本仓门禁终检：`pnpm docs:check` + `openspec validate --specs`（13 passed）不回退 → 见提交后记录

## 4. 归档

- [x] 4.1 `openspec archive sink-known-defects`，验证：主规格两处措辞已同步（两个 Requirement 均改指 `known-defects.md`，旧措辞 0 残留）、`openspec list` 无该变更、validate --specs 13 passed、docs:check All passed —— 归档落点 `archive/2026-09-24-sink-known-defects/`；随后变更 ② `dissolve-workflow-doc` 才有行数余量
