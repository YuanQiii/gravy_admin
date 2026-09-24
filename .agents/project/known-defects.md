# 已知缺陷与待确认

> 状态描述的唯一家（规格「状态描述的唯一家与强制状态标注」钉住；2026-09-24 自根 `AGENTS.md` 下沉，见变更 `sink-known-defects`）。什么已修、什么还没定性、已知的失败与规范脱节都在这里。改动任何一项时，连同**复核方式**一起更新——只写结论的句子会腐烂，写明怎么验证的句子不会。

## 已修：依赖方向守护曾有一个执行盲区（2026-09-21）

`package.json` 的 `lint` glob 原为 `{src,apps,libs,test}/**/*.ts`：其中 `src`、`libs` 是**单应用时代的残留目录**（现已不存在），而 **`packages/` 缺失**。后果是 `eslint.config.mjs` 里 `files: ['packages/**/*.ts']` 的 `no-restricted-imports`（**ADR 0010 的依赖方向守护**）**全仓没有任何命令会执行它**——规则定义了，却从来没有跑过。

已改为 `{apps,packages,test}/**/*.ts`；重测后 lint 基线从 **1068 条升至 1718 条**（+650，全部来自 `packages/`）—— 这 650 条此前从未被任何命令看到。

**复核方式**：`eslint "{apps,packages,test}/**/*.ts" | tail -1` 报出的问题数应包含来自 `packages/` 的条目；并核对四个 workspace 包（`apps/admin`、`apps/mall`、`packages/core`、`packages/domain`）**均无自己的 `scripts`** —— 即 `pnpm lint` 是全仓唯一的 lint 入口。

## 已修：`.agents/project/architecture.md` 长期保留一条已被取代的守卫写法（2026-09-21）

该文件原写「受保护接口显式使用 `JwtAuthGuard`」，并要求「系统管理 Controller 统一使用 `@UseGuards(JwtAuthGuard, GuestWriteGuard, RolesGuard, PermissionsGuard)`」——那是被 `AccessGuard` 取代的旧模式，实测全仓这样写的 controller **0 个**。同一条错误也曾在 `AGENTS.md` 出现（同日早些时候已订正为「默认 `AccessGuard` + 5 个刻意变体」），但语料里那份没跟着改。

根因不是"漏改一次"，而是**语料文档复述了根文件的规则**：复述的那份不会随原始规则一起更新。该文件已改为只保留架构层内容（模块结构 / 关键目录 / 双应用边界 / 分页），其余一律改为指针。

**复核方式**：`grep -rn "JwtAuthGuard, GuestWriteGuard, RolesGuard, PermissionsGuard" apps/ --include="*.controller.ts"` 应返回 0；引用 `JwtAuthGuard` 的 controller 应恰好是 auth / profile / dashboard / monitor / online-users 这 5 个。

## 待人工确认（尚未定性，不要照此行动）

1. **9 个 `.env.*` 文件已入库**：根 `.env.development` / `.env.production` / `.env.test`，加 `apps/admin/` 与 `apps/mall/` 下各 3 个（根 `.env.example` 属有意入库；`.env`、`.env.e2e` 未入库）。`.gitignore` 只忽略 `.env` 与 `.env.*.local`。若这些文件含真实凭据，属**历史泄露**——git 历史会被索引，仅删当前文件不够，需轮换凭据。
   复核：`git ls-files | grep "\.env"` 列出已入库清单，逐个确认是否只有示例值 / 占位值。
2. **`packages/domain/package.json` 的 `main` / `types`** 指向 `../../dist/packages/domain/domain/src/index.js`（多一段 `/domain/`），而 `packages/core` 的 `main` 少了一段 tsc 实际产出的 `src` 路径。应用目前经 tsconfig `paths` 直接消费源码，故可能是不生效的死配置。
   复核：先确认 `dist/` 里的实际产物路径，再决定改哪一边。
3. **根 `tsconfig.json` 的 `@/*` → `src/*`** 与 `apps/*/src` 布局不匹配（单应用残留）。影响面**限于裸跑** `tsc --noEmit` 的场景（会成批报 TS2307）；按 workspace 逐个跑（`-p apps/<app>/tsconfig.json`）不受影响 —— 这也是 Gate 表 typecheck 的实测方式。
   复核：`tsc --noEmit` 报 TS2307，而 `tsc -p apps/admin/tsconfig.json --noEmit` 为 0 错误 —— 两者并存即证明该残留仍在。
4. **`UsersService.remove()` 不失效被删用户的权限缓存**（已定性为**有意非目标**，原因见 [../../docs/experience/pitfalls.md](../../docs/experience/pitfalls.md) 的「已声明为边界（勿顺手做）」一节）：被删 / 被禁用的用户在 access token TTL 内仍持旧权限码，另立变更跟踪 JWT 撤销联动。**不要顺手补失效逻辑。**
   复核：`remove()` 方法体内 `invalidate` 命中 0 次。
5. **`$transaction` 规范与实际脱节**（判据见 [database.md](database.md)）：全仓 `$transaction(` 调用点仅 **18 处 / 10 个文件**，其中 admin 业务代码仅 4 处（`modules/auth/auth.service.ts` 1 处、`modules/addresses/addresses.service.ts` 3 处）。
   复核：用 Grep 统计 `\$transaction\(`（glob `*.ts`，排除 `test/`）与各 Service 内 `prisma.<model>.create|update|delete|upsert` 的调用点数，两者量级差异即为缺口。
6. **`QueryInquiryDto.status` 无枚举白名单**：询价列表的 `status` 过滤只有 `@IsString()`（`packages/domain/src/inquiry/inquiries/dto/query-inquiry.dto.ts`），传任意字符串静默返回空列表；而同一份 DTO 的 `sortBy` 是硬校验（`@SortWhitelist`，白名单外 400），两种口径并存。全仓 Query 层用 `@IsEnum` 的只有 users / menu 两处，brand / filter / equipment / catalog / customer 五个与它同形 —— 故**当前不改**（不泄露数据、不损坏状态；加 `@IsIn` 属新增约束，按本仓规矩要动规格）。不要顺手收紧。
   复核：该 DTO 内 `status` 只见 `@IsString()`；对照 `apps/admin/src/modules/system/users/dto/query-user.dto.ts` 的 `@IsEnum`。
7. **mall 的 `touchSessionByJti` 是死代码（接线 / 降级为仅统计 / 删除，三选一未定）**：`apps/mall/src/modules/customer-auth/customer-token.service.ts:63` 定义了它，但 **mall 侧零调用点**（admin 侧有对照实现与调用：`apps/admin/src/modules/auth/token.service.ts:83` 定义、`apps/admin/src/core/interceptors/session-heartbeat.interceptor.ts:33` 调用）。在**无状态 access token** 前提下 `lastActiveAt` 无法用于强制下线，只能作观测指标——故"要不要为客户会话活性买单"属**业务决策**，尚未拍板。**不要顺手删**（删它要动 `@gvray/core` 的 `SessionStore` 接缝与测试）；也不得借此把 access token 改成有状态——那是 [ADR 0019](../../docs/adr/0019-retire-wayfinder-in-favour-of-openspec.md) 的禁止重开项。
   复核：`grep -rn "touchSessionByJti" apps/ packages/ --include=*.ts` → mall 侧只见定义（`customer-token.service.ts:63`）、admin 侧见定义 + 拦截器调用；mall 内**无**调用点。
