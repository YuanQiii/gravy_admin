# MEMORY.md — gvray 长期笔记

> 流水与证据链在 `YYYY-MM-DD.md`；本文件只留跨会话仍要用的结论。

## 文档体系

- **三层载体**：`AGENTS.md`（自动加载入口，**200 行零余量**）> `.agents/project/`（**唯一**语料目录，9 篇）> 源码 / Swagger（冲突以源码为准）。根 `CLAUDE.md` 仅一行 `@AGENTS.md`。
- **单一所有者**：状态＝`AGENTS.md`「已知缺陷」· 术语＝`CONTEXT.md`(109 行) · 决策＝`docs/adr/`(19 篇) · 行为契约＝`openspec/specs/`(10 目录/13 规格) · 路由表＝`AGENTS.md` 那张表。语料不得复述根文件规则；**改根文件规则时 grep 语料是否同写**。往 `AGENTS.md` 加内容前必须先做 ADR 0017 预告的下沉。
- 🚫 **wayfinder 已删**（git `9e8fe74`），专题规划唯一机制＝openspec（ADR 0019）。⚠️ **ticket/ADR 里的"待定"先 grep 代码核对**——本仓连续 4 个都是"代码跑在前面、清单滞后"。
- `pnpm docs:check`（`scripts/check-docs.mjs`，零依赖）查四类：链接可达 / 提到的命令存在 / 无指向根文件的 `§` / 语料目录无 `README.md`。**改名或移动目录后必须重算相对链接深度**（曾一次抓到 13 条死链）。不覆盖 `openspec/`、`.workbuddy/`。
- **`docs/` 的来源（除 ADR）**：四篇核心文档**不是提示词生成的**——是 **upstream 作者 Gavin Birkhoff 人工手写**（`UNIFIED_RESPONSE_GUIDE.md` 2025-07-26 → `DOCKER_DEPLOYMENT.md` 2026-04-20 → `CONFIGS_ANALYSIS.md` 2026-07-01），`8650588`（2026-08-06）只做 **R100 重命名**收编。真正的生成提示词库是 **P0–P7.4**（`docs/ai-engineering-playbook.md` **783 行** + `workflow.md` 319 行），2026-09-22 `620d642`（删 9 篇"已结晶"文档）已删 → 取回 `git show 620d642^:docs/ai-engineering-{playbook,workflow}.md`；其中只有 **P7.1（回填 `docs/experience/`）与 P7.3（防腐体检）** 管 `docs/`。⚠️ 旧笔记"playbook 1102 行"是错的（783+319=1102）。今日等价物＝skill `agent-constraint-docs`（`references/prompt-template.md`）、`writing-for-agents`。
- **两个"骨架"（本仓术语，源自 playbook）**：**资产骨架**＝P0／步骤 1 一次建出的文件集 `AGENTS.md` + `CONTEXT.md` + `.agents/project/` + `docs/adr/` + 经验库 + 工具指针（⚠️ 清单第 2/3 项**已被 ADR 0017 推翻**：2000 字符上限已放弃、`.agents/project/README.md` 已删——照抄 P0 会产生已废弃结构）。**规格骨架**＝`openspec init --tools <列表> --language zh` 的产物（**禁止用提示词模拟**：手写会漏各工具斜杠命令/skill 且无法随 CLI 升级），AI 只填 `config.yaml` 的 `context` 字段。
- ⚠️ **经验库的条目约定只有一个家：`docs/experience/README.md` 的「维护约定」第 6–8 条**（2026-09-23 从桶里上移）。要点：格式 `[P<号>] 一句结论 + 根因 / 规避 / 先例（按需）`、**"症状"非必须**、**编号冻结禁重排**（空号＝已退休物证；memory 日志在引用 P7/P9/P17）、单条 ≤ 约 300 字符（现存最长 835，待拆）、退休＝删除＋提交信息记"已由 X 取代"或原地留 `取代者：`。**单文件行数上限只在 `AGENTS.md` 红线表维护**（`pitfalls.md` 现值 **54 行**）——桶文件只留条目 + 指针，**不要再把规则写回文件里**。
- **经验库已扁平（变更 `flatten-experience-library`，2026-09-23 归档并同步主规格）**：`docs/experience/` = `README.md` + `pitfalls.md` + `patterns.md` **三个平铺文件**，无子目录；`constraint-docs` 规格现在**明写**这一形态（SHALL 平铺 + Scenario「遍历经验层只见平铺文件」）。**移动/改名文档路径的标准动作**（照该规格「目录改名后四处表述一致」Scenario 扩展）：`mv`（**不用 `git rm`**：本工作区会清空整目录）→ **全部相对链接降一层** → 同笔改「根文件知识位置表 / `CONTEXT.md` 词条 / `docs/README.md` 索引 / 经验层自身 README」+ `AGENTS.md` 红线表 glob → `docs:check` 兜底（它按被检文件自身目录解析，是唯一能自动抓漏的门禁；实测移动后立刻报出 2 条死链）→ 历史引用（`archive/`、ADR、`reports/`、`tmp/`）**刻意不改**。⚠️ **归档验证要点**：MODIFIED 必须载全原 Scenario，否则归档会**静默丢场景**（本次归档后主规格保留了原 2 条 + 新增 1 条即通过判据）。
- **文档两层结构（docs 详版 + `.agents/project/` 摘要）只在这三对存在**：`configs`（106/32 行）、`deployment`（224/55）、`response-format`（100/28）。语料篇一律以「详细说明见 ../../docs/x.md」开头 + 一句「以源码为准」兜底 —— 是**摘要 + 指针**，不是副本，别在别处再建第三层。
- 本仓 **markdown 不归 formatter**；`file:///` 绝对路径是反复出现的缺陷形态，见到就改。
- ⚠️ **未机器强制** 的 4 条：自增 `id` 不外露、权限码不硬编码、`core → domain` 无守卫、`$transaction` 判据。

## openspec 流水线

- 状态：**无在途变更**（末次归档 **`flatten-experience-library`**，2026-09-23）· archive **44** · `validate --specs` 13 passed · `docs:check` All passed。⚠️ **`main` 领先上一远端点 4 个提交未推送**（`main` 无上游跟踪）。⚠️ 归档 ≠ 生产生效。手册＝`.workbuddy/skills/openspec-issue-sweep/`（**项目级 skill 无法用 Skill 工具加载 → 直接 Read SKILL.md**）。
- 归档坑：① `--strict` 要求 MODIFIED 承载原 Requirement 的**全部** Scenario → 纠正错误主张改走 **REMOVED + ADDED**；② 同一 Requirement 被多个未归档变更改写时，后归档者把 delta 重放到**合并后**主规格；`archive -y` 每次只报第一个冲突，循环修；③ `## Purpose` 不属 delta，直接改主规格。
- 技能载体：`.trae/`（14 文件）**已删（2026-09-23）**，镜像脚本 + `openspec:sync-skills` 一并删 → **7 个生成技能只存在于 `.workbuddy/skills/`（唯一副本）**；`.workbuddy/` 已跟踪 18 文件。
- 升级 CLI 后重建配方：临时目录 `openspec init --tools trae --no-animation` → 产物逐字节相同 → `skills/` 覆盖到 `.workbuddy/skills/`。⚠️ openspec **无 `workbuddy` target**，只能走这条。⚠️ 若又要写镜像脚本，用**显式白名单**——按 `openspec-` 前缀判 stale 会删掉仅存在于目标侧的手写 skill。

## 仓库高危事实

- 🚨 **凭据泄露（实测未修）**：远端**公开**（无鉴权 curl 200）；`JWT_SECRET` 四处相同（指纹 `c16ffb94169a`）→ **必须轮换**；`.env.production` 三处 sha256 `5e884898da28` ＝明文 `password`，compose 另有 `${POSTGRES_PASSWORD:-password}` 兜底；mall 与 admin 的 `DATABASE_URL` 完全一致（同库 + `postgres` 超管）；`.dockerignore` 未排已入库的 `.env.{development,production,test}`。
- **16.6 MB 业务数据 dump 已入库**：`prisma/scripts/migrate_af_eqm_to_gvray.sql`（六表全量，git 侧不可回收）。
- **Node 版本三处不一致**：Dockerfile ×2 = 20 / CI = 22 / 无 `.nvmrc` / 无 `engines`。**级联是 DB 级的**：schema 未声明 `relationMode`，`0_init/migration.sql` 有真实 `FOREIGN KEY`。

## git / 门禁 / 本机环境

- 🚨 **`git rm` 会清空该文件所在整个目录**（三次复现，曾三次清空 `docs/`）→ 用 `rm <file>` + `git add -A <dir>`；恢复 `git checkout -- <dir>`。同源：`git switch -c` 造"未出生分支"。批量操作先小步验证。
- 推送目标＝`YuanQiii/gravy_admin`（拼写 **gravy**，全权限）；上游 `gvray/gvray-admin` 本机只读。无 SSH key → HTTPS；`main` 无上游跟踪 → `-u origin main`。
- **代理不信环境变量**（4780/3390 失效，**7897 常可用**）→ 显式 `git -c http.proxy=http://127.0.0.1:7897`、`curl -x`；偶发握手失败重试一两次即成功。
- **CI**：`ci.yml`（typecheck×4 + test + lint-ratchet）+ `docs-check.yml`（**必须独立成文**，否则 `paths: ["**","!**.md"]` 会连文档检查一起跳过）。
- **棘轮**：改动集——push 取 `^1..merge`，无 merge 且 >50 文件退回 `sha^1..sha`；判据——**逐文件**比基线，fmt 只卡「基线合规→现在不合规」+ 新文件，lint 只卡 error 上升；比较前 `tr -d '\r'`。⚠️ `eslint --stdin` 必须真管内容进去（漏了静默返回 0 → 假的"两边都是 0"）。
- **提交粒度**按关注点分笔，安全修复不与机制变更同笔；中文 body 写「为什么 + 复测数字」。**拆提交后逐提交验门禁**：新增文件与引用它的文件分笔会让中间树死链（判据＝**链接依赖**：新 ADR 与全部引用同笔）→ 每笔都要拿 `git archive <sha>` 出来的树跑一次 `check-docs.mjs`。
- **换行判定只用 `git ls-files --eol`**（索引 `i/lf`）→ Windows 上 `prettier --check` 报「全文件不合规」是**假阳性**，CI 看不到。
- **本机坑**：`pnpm` 在 Git-Bash 崩 → `node "C:/nvm4w/nodejs/node_modules/corepack/dist/pnpm.js"`；**无 `find`**；`sort -u` 调到 `sort.exe`（用 `awk "!seen[$0]++"`）；`/tmp` 不可靠 → `$TEMP`；**kill `npm ci` 毁半个 `node_modules`**（安装残缺 ≠ 仓库缺陷）。
- **`openapi/` 是 gitignored 生成物**：不进提交、`git diff` 看不到；导出须**显式指定地址**（`--admin 3002 --mall 3001`，3000 常被 mall 占），核对 `info.title`；起双应用时 `nest start` 放进**不结束的后台任务**；curl 127.0.0.1 要 `--noproxy '*'`。**基线：admin 123 路径 / 126 schema、mall 28 / 19**。

## 经验定位置（先分流）

**判据 → 去向**：机器能查的 → 配置 / lint / `.gitattributes`；不变量 / 顺序断言 → 测试名 + 清单常量（`access.guard.spec.ts`）；"为什么这样" → 代码注释；被否决的方案 + 触发条件 → `docs/adr/`；只在人操作时有用 → `docs/` 的 how-to；其余 → `docs/experience/`。**形态先于位置**：只对下个项目/会话有用 → skill；只对本仓当前形态有用 → 文档；能机器检查 → 配置/测试。坑清单必须能"退休"。

- **判"能不能删"三判据**：① 有人引用吗（grep 全仓，含 scripts/CI/package.json/specs/隐藏目录）② 在途工作吗 ③ 能重建吗。先例：`.archify/` **已整目录退役（2026-09-23）**——3.6 MB 入库却**零入口**（5 手写 `.json` + 5 渲染 `.html`；唯一引用过它的《请求生命周期指南》已于 09-21 删除）→ 判决理由是"零引用/零入口"而非"能重建"；内容留 git 历史（`git show 58d5f18:.archify/<f>` 可取回），`.gitignore` 死规则同笔移除。`docs/experience/`（受 spec 约束 → 不可删）。
- ⚠️ 用 `head` 截断搜索结果后不得下"不存在"结论；别用"文件数"判断目录空不空。

## 业务领域（答业务问题的基准）

GVRAY 是**滤清器选型 + 询价（RFQ）平台**，不是「商品→购物车→下单支付」电商；`apps/mall` 是纯后端 API，客户界面在仓外（微信生态）。

- 主线：`Equipment` ↔ `Filter` 经 `EquipmentFilter` 建**适配兼容矩阵** → 客户按设备找滤清器 → 收藏/浏览 → **发起询价单** → 提交 → 后台报价。**无 Order / Cart / Payment / Shipment。**
- `Customer` 与后台 `User` 是**两套独立身份**；Mall **无自助注册、无改密端点**（负向契约由 `customer-auth.routes.spec.ts` 表驱动强制）。
- 可见性三分流（`base.service.ts` `isB2cVisibility`）：`anonymous` / `b2c`（预留，同 anonymous）/ `admin`；非 enabled 记录对 B2C 抛 **404 而非 403**。
- 闭环止于「报价」。状态机：`draft → submitted → quoted → expired`，另有 `draft|submitted → cancelled`（终态），**`quoted`/`expired` 不可取消**。客户端 `POST /inquiries/:id/submit` `/cancel`；报价入口 `PATCH /inquiry/inquiries/:id/status`（DTO 强制 `expiresAt`）。
- **缺口**：P0＝① 报价后无出口；② **全链路零通知**。P1＝③ 客户草稿不可改；④ 客户无注册/改密（重置密码唯一路径 admin `PATCH /customer/customers/:id`）；⑤ 微信仅 openid；⑥ 可用性门控在 access token TTL 内不校验（ADR 0011）。P2＝⑦ 报价无版本、`expiresAt` 选填；⑧ 过期仅派生展示态，**全仓无调度**（无 `ScheduleModule`/`@Cron`）→ 需人工置 `expired`。
- **取消的审计人（ADR 0014）**：客户侧流转**显式**写 `updatedById = null`。⚠️ **省略**该键（`undefined`）Prisma 会**保持原值** → 审计人仍指向上一个后台 User。不新增 `cancelledBy`；先提交后取消的单据**保留 `submittedAt`**。

## 询价单编号（改这块前必读）

**后缀是不透明随机 6 位十进制**（`INQ{YYYYMM}-{6位}`），动机是**观感**而非防枚举（编号不作路由键、不跨客户可见、不参与排序、无按单号查询入口）。决策 **ADR 0018**（重开触发：月单量逼近 10⁵，或新增「按单号查询/分享」入口）。

- **生成方不读库、不加锁**：`nextInquiryNo(prefix)` 只做 `randomInt` + `padStart`；唯一性靠唯一约束，冲突由调用方重试（上限 **5**），重试必须**重新生成**候选值。
- ⚠️ **唯一没退休的不变量：事务内重试必须经保存点**。P2002 后裸 catch 重试必然得 `25P02` 且会盖掉真因；唯一实现 `InquiriesService.writeInSavepoint`。**见 `25P02` 先找被吞掉的那个错，别查连接层。**
- 已退休：advisory 锁、`MAX(regexp_replace(...))` 序推导、锁/推导/写入串行化。量级：期望重试 ≈ N²/(2·10⁶) → 10³ 约 0.5 次/月、10⁴ 约 50 次/月；**后缀不承载语义**，顺序/统计一律用 `createdAt`。回滚旧代码会把随机后缀当序号 → 可能生成 7 位（不崩、仍唯一），共存窗口宜短。
- 常量：`INQUIRY_NO_PREFIX` 为前缀真值源、`INQUIRY_NO_SUFFIX_LENGTH/MIN/MAX` 定位宽；**`INQUIRY_NO_FORMAT` 已删**（date-fns 风格串，本仓无 date-fns，出处是未落地设计稿——曾误导一整轮）。
