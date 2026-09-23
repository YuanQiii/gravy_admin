## 1. 规格改写

- [x] 1.1 直接编辑主规格 `openspec/specs/inquiry/spec.md` 的 `## Purpose`：状态流转补 `draft`/`submitted → cancelled` 与"`expired` 与 `cancelled` 均为终态"。验证：该行不再只列四态，且不含 `TBD`。
- [x] 1.2 生成 delta `specs/inquiry/spec.md`：`## MODIFIED Requirements` 整块承载「询价单创建」（66 行 / 11 个 Scenario），`status` 常量值补 `cancelled`。验证：`openspec validate align-inquiry-status-enumeration --strict` → valid。

## 2. 收尾

- [ ] 2.1 归档：`openspec archive align-inquiry-status-enumeration -y`，随后 `openspec validate --specs`。验证：归档 Totals 为 `~ 1`；`validate --specs` 13 passed / 0 failed。
- [ ] 2.2 归档后核对「主规格 = delta」：归一化后 `diff` 为空；并确认主规格「询价单创建」的常量值已含 `cancelled`。验证：`grep -c "常量值：draft/submitted/quoted/expired/cancelled" openspec/specs/inquiry/spec.md` = 1。

## 实施记录

- 断言式提取：delta 由脚本从主规格取块 + 锚点命中数断言（必须恰好 1 次）+ 单点替换生成，未手抄 11 个 Scenario。锚点最终命中 1 次，块内场景数 11，与原 Requirement 一致。
- 偏离说明：`## Purpose` 的修改**不在 delta 内**（delta 不覆盖 Purpose），是按 openspec artifacts 指令直接编辑主规格的，已在决策 3 留痕。
- 本变更与同日归档的 `randomize-inquiry-no-suffix` 改的是 `specs/inquiry/spec.md` 的不同 Requirement，无 delta 重放需求（后者已先归档，主规格是本次的基底）。
