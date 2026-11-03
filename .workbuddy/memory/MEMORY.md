# MEMORY.md — gvray 长期笔记

> 流水与证据链在 `YYYY-MM-DD.md`；本文件只留跨会话仍要用的结论。

## 文档体系

- **三层载体**：`AGENTS.md`（自动加载入口，红线 ≤200 行）> `.agents/project/`（**唯一**语料目录，9 篇）> 源码 / Swagger（冲突以源码为准）。根 `CLAUDE.md` 仅一行 `@AGENTS.md`。
- **单一所有者**：状态＝语料 `known-defects.md` · 术语＝`CONTEXT.md` · 决策＝`docs/adr/`(19 篇) · 行为契约＝`openspec/specs/`(13 规格) · 路由表＝`AGENTS.md` 那张表。语料不得复述根文件规则；改根文件规则时 grep 语料是否同写。wayfinder 已删，专题规划唯一机制＝openspec（ADR 0019）。
- `pnpm docs:check` 查四类：链接可达 / 命令存在 / 无指向根文件的 `§` / 语料无 README。**移动/改名目录后必须重算相对链接深度**；它按被检文件自身目录解析，是唯一能自动抓漏的门禁。
- **经验库**：`docs/experience/` 平铺三文件（README + pitfalls + patterns）。条目约定只在 `docs/experience/README.md`「维护约定」6–8 条：`[P<号>] 结论+根因/规避`、编号冻结禁重排、单条 ≤300 字符、退休＝删除＋提交信息记"已由 X 取代"。单文件行数上限只在 `AGENTS.md` 红线表维护。移动路径标准动作：`mv`（**不用 `git rm`**）→ 链接降层 → 同笔改四处表述 → `docs:check` 兜底；历史引用刻意不改。归档时 MODIFIED 必须载全原 Scenario，否则静默丢场景。
- `docs/` 核心文档（除 ADR）是 upstream 作者手写，非提示词生成；P0–P7.4 playbook 已删（`620d642`），可 `git show 620d642^:docs/...` 取回。两个"骨架"术语源自 playbook；规格骨架**必须** `openspec init` 生成，禁止提示词模拟。
- ⚠️ 未机器强制 4 条：自增 `id` 不外露、权限码不硬编码、`core → domain` 无守卫、`$transaction` 判据。

## openspec 流水线

- 状态（2026-09-23 末次归档）：无在途变更 · archive 44 · validate --specs 13 passed · docs:check passed。手册＝`.workbuddy/skills/openspec-issue-sweep/`（项目级 skill 需直接 Read）。`main` 领先远端若干提交未推送（无上游跟踪）。
- 归档坑：`--strict` 要求 MODIFIED 承载全部原 Scenario（纠正错误主张改 REMOVED+ADDED）；同 Requirement 多变更改写时后归档者重放到合并后主规格，`archive -y` 每次只报第一个冲突；`## Purpose` 直接改主规格。
- 7 个生成技能只在 `.workbuddy/skills/`（唯一副本）。CLI 升级重建配方：临时目录 `openspec init --tools trae --no-animation` → skills/ 覆盖过去（openspec 无 workbuddy target）；写镜像脚本要用显式白名单。

## 仓库高危事实

- 🚨 **凭据泄露（未修）**：远端公开；`JWT_SECRET` 四处相同须轮换；`.env.production` 三处明文 `password`；mall/admin 同库同超管；`.dockerignore` 未排已入库 `.env.*`。
- 16.6 MB 业务数据 dump 已入库（`prisma/scripts/migrate_af_eqm_to_gvray.sql`）。Node 版本三处不一致（Dockerfile 20 / CI 22 / 无 engines）。级联是 DB 级外键。
- **workspace 包之间无依赖声明**：`@gvray/*` 靠 tsconfig `paths` + jest `moduleNameMapper` 解析——**新增跨包 import 改这两处，不改 dependencies**。依赖 DAG（ADR 0010）：apps→{core,domain}、domain→core，**core 不得 import domain**（无守卫）。

## git / 门禁 / 本机环境

- 🚨 **`git rm` 会清空所在整个目录**（三次复现）→ 用 `rm <file>` + `git add -A <dir>`。`git switch -c` 会造"未出生分支"。批量操作先小步验证。
- 推送＝`YuanQiii/gravy_admin`（HTTPS，GCM 有凭据）；上游 `gvray/gvray-admin` 只读。**代理不信环境变量，`127.0.0.1:7897` 常可用** → 显式 `git -c http.proxy=...` / `curl -x`；握手偶发失败重试即可。
- CI：`ci.yml`（typecheck×4+test+lint-ratchet）+ `docs-check.yml`（须独立成文）。棘轮判据：逐文件比基线，fmt 卡变差+新文件、lint 卡 error 上升；`eslint --stdin` 必须真管内容。换行判定只用 `git ls-files --eol`（Windows prettier 假阳性）。
- 提交按关注点分笔；拆提交后逐提交验门禁（链接依赖同笔）。
- **本机坑**：`pnpm` 在 Git-Bash 崩 → `node "C:/nvm4w/nodejs/node_modules/corepack/dist/pnpm.js"`；无 `find`；`sort -u` 用 `awk "!seen[$0]++"`；`/tmp` 不可靠 → `$TEMP`；kill `npm ci` 毁半个 `node_modules`。
- **端口**：⚠️ Windows 上 3000 报 `EACCES` 不是被占用，而是 **WinNAT/Hyper-V 保留端口段**（`netsh interface ipv4 show excludedportrange protocol=tcp` 可查，**每次重启后段会漂移**，2026-09-29 实测 2907–3006 + 3007–3106 被占 → 3000/3001/3002 全挂，3200/8080 可用）。起服务前先 `netsh` 查段或用 node socket 试绑。管理员 `net stop winnat && net start winnat` 可临时释放。
- **openapi 导出**：`openapi/` 是 gitignored 生成物；导出须显式指定地址（`--admin <p1> --mall <p2>`，端口按上条先探测）并核对 `info.title`；`nest start` 放不结束的后台任务；curl 127.0.0.1 要 `--noproxy '*'`。基线：admin 123 路径/126 schema、mall 28/19。

## 业务领域（答业务问题的基准）

GVRAY 是**滤清器选型 + 询价（RFQ）平台**；`apps/mall` 纯后端 API，客户界面在仓外（微信生态）。主线：`Equipment`↔`Filter` 经 `EquipmentFilter` 适配矩阵 → 询价单 → 报价。**无 Order/Cart/Payment/Shipment**。

- `Customer` 与后台 `User` 两套身份；Mall 无自助注册/改密。可见性三分流：非 enabled 对 B2C 抛 **404 非 403**。
- 询价状态机：`draft → submitted → quoted → expired`，`draft|submitted → cancelled` 终态；`quoted/expired` 不可取消。报价入口 `PATCH /inquiry/inquiries/:id/status`（DTO 强制 `expiresAt`）。
- **缺口** P0：报价后无出口、全链路零通知。P1：草稿不可改、无注册/改密、微信仅 openid、TTL 内不校验可用性。P2：报价无版本、过期仅派生展示态（全仓无调度，需人工置 expired）。
- **取消审计（ADR 0014）**：客户侧流转显式写 `updatedById = null`；省略该键 Prisma 会保持原值。先提交后取消保留 `submittedAt`。

## 询价单编号（ADR 0018）

后缀＝不透明随机 6 位十进制（动机是观感非防枚举）。生成方不读库不加锁，唯一性靠唯一约束，冲突重试上限 5 且必须重新生成。⚠️ **不变量：事务内重试必须经保存点**——P2002 后裸 catch 重试必得 `25P02` 且盖掉真因；唯一实现 `InquiriesService.writeInSavepoint`，见 25P02 先找被吞的错。已退休：advisory 锁、MAX(regexp_replace) 推导。常量 `INQUIRY_NO_PREFIX/SUFFIX_LENGTH/MIN/MAX`；`INQUIRY_NO_FORMAT` 已删（本仓无 date-fns）。

## 经验定位置（先分流）

机器能查→配置/lint；不变量→测试名；"为什么"→注释；被否决方案→ADR；人用 how-to→docs/；其余→`docs/experience/`。判"能不能删"三判据：①有人引用吗（grep 全仓含隐藏目录）②在途工作吗 ③能重建吗（先例：`.archify/` 因零入口退役）。⚠️ head 截断后不得下"不存在"结论。
