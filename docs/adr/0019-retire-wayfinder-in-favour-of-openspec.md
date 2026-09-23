# ADR 0019: 退役 wayfinder，专题规划归口 openspec

- 状态：已接受
- 日期：2026-09-23
- 关联：ADR 0017（约束体系重构；本 ADR 是其决策 3「登记 6 处知识位置」的**减项**）、ADR 0014（T01/T02 的决策落点）

## 背景

`wayfinder/`（`map.md` + 4 个 ticket，共 5 个文件 / 137 行）是 2026-09-10 引入的**在役专题地图**，用于推进"mall 自助业务逻辑闭环审查修复"。`AGENTS.md` 的「知识位置」把它登记为 6 处知识载体之一，`docs:check` 的扫描范围也含它。

本仓同时已有 openspec（`specs/` 行为契约 + `changes/` 变更流水线 + `archive/`）。**两者功能重叠**：都承载"一个专题的目标、已定决策、待办"。

2026-09-23 逐个核对四个 ticket 后，暴露两个事实。

**事实一：四个 ticket 中三个的实质内容早已由代码落地——地图不是被当作决策入口使用的。**

| Ticket | 核对结果 | 证据 |
| --- | --- | --- |
| T01 询价 CANCELLED 状态机 | Resolution 首句即「**本 ticket 的前提已过期**」 | 设计已于 ADR 0014 决策 1（**2026-09-10**，早于地图写就）定案并落地 |
| T02 客户提交/取消端点契约 | Question 写「`mall-inquiries.controller.ts` 仅暴露 create/list/detail」，而两个端点早已存在 | `apps/mall/src/modules/mall/inquiries/mall-inquiries.controller.ts:62`、`:85` |
| T03 浏览历史埋点与收藏校验 | **三问全部已被代码回答** | 埋点：`history-side-effect.service.ts:28` 内部调用 `recordView`，`history.controller.ts:26` 注明"不暴露为公开接口"；收藏校验口径：`customer-activity.service.ts:97` 用独立错误码 `FILTER_NOT_AVAILABLE`（未沿用询价的 `EQUIPMENT_FILTER_NOT_FOUND`）；map「Not yet specified」唯一那条（列表侧对已删/停用 filter 的二次确认）已在 `customer-activity.service.ts:168-169` 与 `:287-288` 实现 |
| T04 客户会话活性语义 | **4 问中 3 问已落地**，仅剩 1 问真开口 | 受信代理已重写为 `packages/core/src/core/client-ip.resolver.ts`（"只认 `req.ip`，绝不越过 trust proxy 信任边界读头"）+ `bootstrap/configure-app.ts:28` 接线，mall 已迁移（`core/decorators/client-info.decorator.ts`） |

也就是说：地图的"规划"价值未兑现，只剩**事后记账**——四个 ticket 里有三个是在代码跑完之后才被收口的。

**事实二：双轨制的维护成本已经显现。** T01/T02 的收口必须同时写 ticket、改 ADR 0014、改 `openspec/specs/`；而 map 只是**索引**、细节只在 ticket（T01+T02 共 46 非空行 → map 的「Decisions so far」仅 5 行），任何一次收口都要人工在三处对齐。

## 决策

1. **退役 wayfinder**：删除 `wayfinder/`（`map.md` + `tickets/t01..t04`）。本仓不再使用该机制——**专题规划的唯一机制是 openspec**：行为契约落 `openspec/specs/`，在途提案走 `openspec/changes/`，归档走 `openspec/changes/archive/`。
2. **`AGENTS.md`「知识位置」移除 `wayfinder/` 一行**，登记的知识载体 6 → 5 处。
3. **`docs:check` 的扫描范围移除 `wayfinder/`**（`scripts/check-docs.mjs` 的 `CONFIG.extraDirs`；覆盖文件数 44 → **39**，实测）。这是对 `openspec/specs/constraint-docs/spec.md` 的 Requirement「文档自检的覆盖范围与检查项」的修改，按本仓规矩走 openspec 变更 `retire-wayfinder` 后归档，未手工改主规格以外的东西。
4. **`.github/workflows/docs-check.yml` 的 `paths` 移除 2 处 `'wayfinder/**'`**——否则目录删除后该 workflow 对这类改动永不再触发。
5. **`wayfinder/` 的遗产逐项接收**（不随目录一起消失）：
   - T01/T02 的决策 → 已在 **ADR 0014** + `openspec/specs/inquiry/`（本 ADR 只做指向，不复制）。
   - T03 的结论 → 已由 `apps/mall/src/modules/customer-activity/` 的代码与注释承载。**未为它开变更**，理由见下方「理由」第三条。
   - T04 的残余开口 → 由决策 6 接收。
   - map 的 `Out of scope` 与 `Notes` 中的**禁止重开项** → 由下方同名小节接收。
   - 全文在 git 历史 `9e8fe74` 可完整取回（`git show 9e8fe74:wayfinder/map.md` 等）。
6. **T04 的残余开口登记为待确认项**：`apps/mall/src/modules/customer-auth/customer-token.service.ts:63` 的 `touchSessionByJti` 在 mall **零调用点**（admin 侧有 `core/interceptors/session-heartbeat.interceptor.ts:33` 调用它），「接线 / 降级为仅统计 / 删除死代码」三选一未定。写入 `AGENTS.md` 的「已知缺陷与待确认」，**不在本 ADR 决定**——它是业务决策，不是退役机制的一部分。
7. **连带修复一处口径冲突**（属 T04 第 3 问的遗留，非独立议题）：`apps/admin/src/modules/auth/auth.service.ts:567` 原有一个私有 `getClientIp`，**无条件信任 `x-forwarded-for` / `x-real-ip` / `x-client-ip` / `x-cluster-client-ip`**，其返回值在 `:155` 被用于**登录 IP 记录**——与决策 5 所述的 `client-ip.resolver.ts` 新口径直接冲突（core 修了、mall 迁了、admin 漏了）。可伪造转发头即可污染登录审计记录（不放大量限流，因限流键是 `loginDto.account`）。同日改用 `@gvray/core` 的 client-ip resolver。

## 禁止重开项（从 map 迁入）

- **access token 即退即失效 / 状态化会话** —— `Q5` **已否决**。在**无状态 access token**（strategy 只验签名、不查 Redis 会话）前提下，5m TTL + refresh token 撤销已阻断续期；改为状态化会话会动到核心鉴权路径，属独立高风险 effort。**不因 wayfinder 退役而重新开启**；如要重启，须作为独立变更提案并先推翻本项。
- **非 mall 端修复**（admin 代管、后台询价 `status` 端点）不在该专题范围内——该专题已随本 ADR 终止，不再作为"待办"存在。

## 理由

- **判据是"有人真的在用它"，不是它设计得好不好。** wayfinder 的模型（索引 + ticket + fog + 禁止重开项）是自洽的，本 ADR 不否认其设计；但本仓**从未按它工作**——四个 ticket 中三个的实质内容由代码先行落地，地图只在事后补 Resolution。一个"只在收口时才被读"的规划机制，成本是纯支出。
- **两套机制做同一件事，必然一方腐化。** 这与 ADR 0017 决策 1 的判据同源：「**没有物理约束，"唯一事实源"就会长出副本并漂移**」。openspec 有 CLI + `validate` + CI；wayfinder 在本仓只有人自觉。**有强制力的一方胜出。**
- **不把 T03/T04 的实质内容搬进这次变更。** "退役一个机制"与"决定它留下的问题怎么答"是两件事。T03 的前提在写单时即已过期（同 T02），而 **"纠正一个前提已过期的问题清单"不该以变更文档的形式存在**——那会凭空造出无人拍板的要求。artifacts 指令也明确禁止"invent a requirement just to satisfy validation"。唯一真开口（T04 的 `touchSessionByJti`）按决策 6 走「已知缺陷」通道。
- **删除不等于丢失。** 全文在 git 历史中可完整取回，且决策 5 已把每项遗产指向它的新家。这符合 `docs/experience/README.md` 维护约定 6「**条目必须能退休**……只增不减的库最后没人读」。

## 后果

- `AGENTS.md` 知识位置 6 → 5 处；「按需阅读与同步更新」表少一行。
- `docs:check` 覆盖文件数 44 → **39**；`docs/project-structure.md`、`README.md`、`README.zh-CN.md` 同步移除该目录条目。
- **代价（明确接受）**：`wayfinder/` 曾提供的"未决问题统一入口"消失了。今后同类问题只能靠 **grep 代码**，而不是读一张地图。接受的依据正是 T03 已经证明的——**地图上的问题列表本身就滞后于代码**，一个滞后的入口不比 grep 更有用。
- **不得再新建 `wayfinder/` 或同类"第二张地图"**；专题推进一律走 openspec。若将来出现"要推进一个跨多会话的专题"，正确做法是开一个 openspec 变更（或其探索性提案），不是重建地图机制。
- `ADR 0014` 的「补充决定」表述**已改为**指向本 ADR，不再指向已删除的目录；同时补明那三条补充决定的权威来源是 ADR 0014 自身（工单随地图退役，但内容不随它消失）。

## 参考

- `openspec/changes/archive/2026-09-23-retire-wayfinder/`（本决策的变更流水线记录：proposal / design / tasks / delta）
- `openspec/specs/constraint-docs/spec.md`（Requirement「文档自检的覆盖范围与检查项」，本次变更对象）
- `docs/adr/0014-inquiry-customer-submit-cancel-and-state-harden.md`（T01/T02 的决策落点）
- `docs/adr/0017-constraint-docs-single-routing-table.md`（路由表单一归口；本 ADR 是其决策 3 的减项）
- `scripts/check-docs.mjs`（`CONFIG.extraDirs`）
- `wayfinder/map.md` 与 `wayfinder/tickets/t01..t04`（**已删除**，全文在 git 历史 `9e8fe74`）
