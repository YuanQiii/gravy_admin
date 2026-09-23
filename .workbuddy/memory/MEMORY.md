# MEMORY.md — gvray 项目长期笔记

> 逐日流水与证据链在 `YYYY-MM-DD.md`；本文件只留**跨会话仍要用的结论**。

## 文档体系与流水线

- **openspec：无在途变更**（末次归档 `retire-wayfinder`）。archive 43 · `specs/` 10 目录 / 13 规格 · `validate --specs` 13 passed · `docs:check` 39 passed。⚠️ 归档 ≠ 生产生效。
- 流水线手册＝`.workbuddy/skills/openspec-issue-sweep/`（含 `references/archive-playbook.md`）。**项目级 skill 无法用 Skill 工具加载 → 直接 Read SKILL.md。**
- 归档坑：① `validate --strict` 要求 MODIFIED 承载原 Requirement 的**全部** Scenario → 纠正错误主张用 **REMOVED + ADDED**（换新名）；② 同一 Requirement 被多个未归档变更改写时，后归档者要把 delta 重放到**合并后**的主规格；`archive -y` 每次只报第一个冲突，循环修到成功；③ `## Purpose` 不属 delta，要改就直编主规格。
- **三层载体**：`AGENTS.md`（自动加载入口，≤200 行）> `.agents/project/`（**唯一**语料目录，9 篇 ≤100 行）> 源码 / Swagger（冲突以源码为准）。根 `CLAUDE.md` 仅一行 `@AGENTS.md`，禁止复制内容。
- **单一所有者**：状态＝`AGENTS.md`「已知缺陷与待确认」· 术语＝`CONTEXT.md` · 决策＝`docs/adr/` · 行为契约＝`openspec/specs/` · 路由表＝`AGENTS.md` 那张表（`docs/README.md` 是 Diátaxis 索引，另一个轴）。语料不得复述根文件规则；**改根文件规则时 grep 语料是否也写着同一句**。
- ⚠️ **`AGENTS.md` 已顶到 200 行零余量** → 再加内容前必须先做 ADR 0017 预告的下沉（「已知缺陷」整节 → 语料篇）。常读核心 1099 行（≤1200）。
- 🚫 **wayfinder 已退役删除**（全文在 git `9e8fe74`）；**专题规划唯一机制是 openspec**，禁止再建"第二张地图"。禁止重开项见 ADR 0019。四个 ticket 前提**全部过期** → 教训：**ticket/ADR 里的"待定"先 grep 代码核对**（本仓连续 4 个都是"代码跑在前面、清单滞后"）。
- 标 **⚠️ 未机器强制** 的 4 条：自增 `id` 不外露、权限码不硬编码、`core → domain` 无守卫、`$transaction` 判据。
- `pnpm docs:check`（零依赖）查四类：相对链接可达 / 文档提到的命令真实存在 / 无指向根文件的 `§` / 语料目录无 `README.md`。**改名或移动目录后必须重算相对链接深度**（曾一次抓到 13 条死链）。不覆盖 `openspec/` 与 `.workbuddy/`。
- **本仓 markdown 不受 formatter 管辖 → 不要擅自格式化 md**。`file:///` 式绝对路径是反复出现的缺陷形态，见到就改。

## openspec 技能载体（`.trae` 已删除，2026-09-23）

- `.trae/` 曾 ＝ `openspec init --tools trae` 的产物（14 文件：`skills/openspec-*` 7 + `commands/opsx-*.md` 7），**已删**；`commands/` 与 `skills/` 是同一份工作流的两种投递格式，WorkBuddy 侧由 7 个 skill 以 `/openspec-*` 覆盖 → 无独有内容。
- `.workbuddy/` **已跟踪 18 文件**（含手写 `openspec-issue-sweep`）——旧笔记「.workbuddy 整体未跟踪」已过期。
- **可重建，且已实测验证再生配方**（临时目录里跑一次即可）：
  `mkdir $TMP/oss && cd $TMP/oss && openspec init --tools trae --no-animation` → 产出的 `.trae/skills/`（7）与仓库版**逐字节相同**，`.trae/commands/` 除 `opsx-verify.md` 外也相同；随后把 `skills/` 覆盖到 `.workbuddy/skills/` 即可。**无全局副作用**（`openspec config list` 前后一致，不注册 store）。
- **`commands/` 与 `skills/` 是同一份工作流**（仅 frontmatter 与个别输入措辞不同）——Trae 的 slash-command 投递格式 vs agent-skill 格式；WorkBuddy 侧已由 7 个 skill 以 `/openspec-*` 覆盖，故 `commands/` 无独有内容可迁移。
- **原地重写**：`.trae` 仍在时，`openspec update --force` 会重写全部 14 文件，其中 13 个与提交版**逐字节相同**（唯 `opsx-verify.md` 不同——提交版被 prettier 弄坏了 frontmatter，`---` 变成 `***`）。**但 tool 探测靠目录存在性**：`.trae` 不在时 update 报 `No configured tools found`，必须 `openspec init --tools trae` 才能恢复该能力。
- openspec 支持 40+ tool target，**`trae` → `.trae`、`codebuddy` → `.codebuddy`，唯独没有 `workbuddy`**（`dist/core/config.js` 的 `AI_TOOLS`；唯一带 `globalSkillsDir` 的是 minimax）→ 想直写 `.workbuddy` 无官方通道，只能走"临时目录生成 + 覆盖"。
- ✅ **`.trae/` 已于 2026-09-23 删除**（14 文件）+ 镜像脚本 `scripts/sync-openspec-skills.ts` 与 `package.json` 的 `openspec:sync-skills` 一并删除 → **本仓 7 个 `openspec-*` 技能只存在于 `.workbuddy/skills/`（唯一副本）**，`--prune` 误删手写 skill 的隐患随之消失。删除依据：内容已在 `.workbuddy/skills`（逐字节相同）、`commands/` 零独有内容、可随时再生。删除前的 `.trae/` 状态（14 文件内容、`opsx-verify.md` 提交版 frontmatter 被 prettier 弄坏为 `***`）全文见 git 历史与 `2026-09-23.md`。
- ⚠️ **删 `.trae` 的代价只有一条**：升级 openspec CLI 后不能再靠 `openspec update`，要走上面那条"临时目录再生 + 覆盖"配方——已写进 `.workbuddy/skills/openspec-issue-sweep/SKILL.md`。**删掉后 `pnpm docs:check` 仍 All passed（40 文件）**；无任何文档提及被删命令。
- `.workbuddy/` **已跟踪 18 文件**（含手写 `openspec-issue-sweep`）——旧笔记「.workbuddy 整体未跟踪」已过期。
- ⚠️ **历史教训（脚本已删，勿重建同类镜像）**：原 `scripts/sync-openspec-skills.ts` 按 **`openspec-` 前缀**判 stale，会把只存在于目标侧的手写 `openspec-issue-sweep/` 整个 `rmSync`；`-- --prune` 是唯一触发路径。若哪天又要写镜像脚本，用**显式白名单**而不是前缀匹配。

## 仓库事实校正（高危）

- 🚨 **凭据泄露面（2026-09-23 实测，未修）**：远端**确为公开**（`gvray/gvray-admin` 与 `YuanQiii/gravy_admin` 无鉴权 curl 均 200）。`JWT_SECRET` 四处**完全相同**（指纹 `c16ffb94169a`，长度 15、字符集 `[a-z0-9-]` → 人工输入风格）→ 只删文件不够，**必须轮换**。⚠️ 「`POSTGRES_PASSWORD` 已分离」≠ 安全：`.env.production` 三处 sha256 `5e884898da28` ＝明文 **`password`**；dev/test 为空值，且 compose 用 `${POSTGRES_PASSWORD:-password}` 兜底。`apps/mall/.env.production` 与 admin 的 `DATABASE_URL` 完全一致（同库 + `postgres` 超管）→ 违反最小权限。`.dockerignore` 只排 `.env` 与 `.env.*.local`，未排已入库的 `.env.{development,production,test}`。
- **16.6 MB / 168,823 行业务数据 dump 已入库**：`prisma/scripts/migrate_af_eqm_to_gvray.sql`（六表全量 pg_dump）。`.dockerignore` 已排除它，**git 侧没有** → 公开仓库下业务数据可见 + 历史体积不可回收。
- **Node 版本三处不一致**：Dockerfile ×2 为 `ARG NODE_VERSION=20`、CI 为 22、**无 `.nvmrc`**、package.json 无 `engines`。审计报告（只读）`reports/dir-structure-audit-20260923.md`（`reports/` gitignore）。
- **级联是 DB 级的**：schema 未声明 `relationMode`（Prisma 默认 `foreignKeys`），`0_init/migration.sql` 有真实 `FOREIGN KEY`。

## git / 门禁 / 本机环境（动 git 前先读）

- 🚨 **本工作区的 `git rm` 会清空该文件所在的整个目录**（受控探针复现三次，曾三次清空 `docs/`）→ 一律 `rm <file>` + `git add -A <dir>`；恢复用 `git checkout -- <dir>`（未提交改动会丢）。同源：`git switch -c` 会造"未出生分支"。**批量文件操作先小步验证。**
- 推送目标＝`YuanQiii/gravy_admin`（拼写 **gravy**，凭据全权限）；上游 `gvray/gvray-admin` 本机只读（403）。无 SSH key → 只能 HTTPS。⚠️ **`main` 无上游跟踪** → 推送要 `-u origin main` 或显式写目标。
- 🛠 **拆提交后必须"逐提交"验证门禁**：把「新增文件」与「引用它的文件」分到不同笔会让中间那笔的树死链（`AGENTS.md` / ADR / 经验库互相链接，`docs:check` 会红）。判据是**链接依赖**：新增 ADR 要与其全部引用同笔。技法：`for c in <sha...>; do d="$TEMP/gvray-$c"; rm -rf "$d"; mkdir -p "$d"; git archive "$c" | tar -x -C "$d"; (cd "$d" && node scripts/check-docs.mjs | tail -1); rm -rf "$d"; done` → 每笔应 `All passed`。
- **提交粒度**：按关注点分笔（`chore` / `docs(scope)` / `feat(x)!` / `fix(scope)`），**不把安全修复与机制变更揉在一笔**；信息用中文，`type(scope): 描述` 只保留英文术语，body 写「为什么 + 复测数字」。
- **代理：不信环境变量，先实测**（4780 / 3390 失效，**7897 一直可用**）→ 显式 `git -c http.proxy=http://127.0.0.1:7897 <cmd>` / `curl -x http://127.0.0.1:7897`；偶发握手失败或断连**重试一两次即成功**，别改 remote / TLS。直连 GitHub 不行。
- **CI 已跑通**：`ci.yml`（typecheck×4 + test + lint-ratchet）+ `docs-check.yml`（**必须独立成文**，否则 `ci.yml` 的 `paths: ["**","!**.md"]` 会把文档检查一起跳过）。
- **棘轮两条判据**：① 改动集——push 取合并提交 `^1..merge`，无 merge 且文件数 >50 退回 `sha^1..sha`；② 判据——**逐文件**对比基线，fmt 只卡「基线合规→现在不合规」+ 新文件，lint 只卡 error 数上升；比较前 `tr -d '\r'`。⚠️ 清单文件里新增单测要写强类型写法，否则 error 上升判红。⚠️ `eslint --stdin` 做基线对比必须真把内容管进去（漏了会静默返回 0，得出假的"两边都是 0"）。
- **换行判定只用 `git ls-files --eol`**（索引 `i/lf`，工作区 19 个 `w/crlf`）→ Windows 上 `prettier --check` 报「全文件不合规」是**假阳性**，CI 看不到。不要用 `git cat-file -p :path` 判断。
- **本机环境坑**：`pnpm` 在 Git-Bash 崩 → `node "C:/nvm4w/nodejs/node_modules/corepack/dist/pnpm.js" <args>`；**没有 `find`**；`sort -u` 会调到 `sort.exe`（用 `awk "!seen[$0]++"`）；`/tmp` 不可靠 → 用 `$TEMP`；`node_modules` 里可能已有同版本 formatter；**kill `npm ci` 会毁掉半个 `node_modules`**（安装残缺 ≠ 仓库缺陷）。
- **`openapi/` 是 gitignored 生成物** → 不进提交、`git diff` 看不到；导出须**显式指定地址**（`--admin 3002 --mall 3001`）——**3000 常被 mall 占用**，默认参数会把 mall 契约写进 `admin.json`。核对 `info.title`。起双应用时 `nest start` 必须放进**不结束的后台任务**（`... & wait`）；curl 到 127.0.0.1 要 `--noproxy '*'`。**导出基线：admin 123 路径 / 126 schema、mall 28 / 19**（title「GVRAY Admin 企业级后台管理系统」/「GVRAY Mall API」）。前端联调切片见 `openapi/inquiry-frontend.md`（不入库）。

## 经验该放哪 —— 先分流，再谈位置

| 判据 | 去向 | 先例 |
| --- | --- | --- |
| 违反它，机器能查出来 | 配置 / lint / `.gitattributes` | `*.sh text eol=lf` |
| 是不变量 / 顺序断言 | 测试名 + 清单常量 | `access.guard.spec.ts` |
| 是"为什么这样 / 刻意如此" | 代码注释 | `access.guard.ts:35` |
| 被否决的方案 + 触发条件 | `docs/adr/` | ADR 0011、0016 |
| 只在人操作时有用 | `docs/` 的 how-to | `deployment.md` |
| 以上都不是 | `docs/experience/` | 隐式 realm 边界 |

**形态先于位置**：只对「下一个项目/会话」有用 → skill；只对本仓当前形态有用 → 文档；能机器检查 → 配置/测试。（1102 行的 `ai-engineering-playbook.md` 本该是 skill，已删，可取回 `git show 56b0d0d:`。）**坑清单必须能"退休"**。
⚠️ **判定"某目录/文件能不能删"用三判据**：① 有没有人引用（grep 全仓，**含 scripts / CI / package.json / specs，且要显式覆盖隐藏目录**）② 是不是在途工作 ③ 能不能重建。先例：`.archify/`（零引用但 5 个 `.json` 是手写图定义、不可重建 → 只删 `*.visual-check.*`）· `.claude/`（空目录 → 可删）· `docs/experience/`（受 spec 约束 → 不可删）。
⚠️ **用 `head` 截断搜索结果后不得下"不存在"的结论**；**别用"文件数"判断目录空不空**（本仓多处刻意用少量长文件承载内容）。

## 业务领域（回答业务问题的基准）

GVRAY 是**滤清器（Filter）选型 + 询价（RFQ）平台**，不是「商品→购物车→下单支付」电商。`apps/mall` 是纯后端 API，客户界面在仓外（微信生态）。

- 主线：`Equipment` ↔ `Filter` 经 `EquipmentFilter` 建**适配兼容矩阵** → 客户按设备找滤清器 → 收藏 / 浏览 → **发起询价单** → 提交 → 后台报价。**无 Order / Cart / Payment / Shipment 模型。**
- `Customer` 与后台 `User` 是**两套独立身份**。Mall **不提供自助注册、不提供改密端点**（负向契约由 `customer-auth.routes.spec.ts` 表驱动强制）。
- 可见性三分流（`base.service.ts` 的 `isB2cVisibility`）：`anonymous` / `b2c`（预留，同 anonymous）/ `admin`；非 enabled 记录对 B2C 抛 **404 而非 403**。
- **闭环止于「报价」**。状态机：`draft → submitted → quoted → expired`，另有 `draft|submitted → cancelled`（终态），**`quoted`/`expired` 不可取消**。客户端 `POST /inquiries/:id/submit` / `/cancel`；报价入口 `PATCH /inquiry/inquiries/:id/status` 置 `quoted`（DTO 强制 `expiresAt`）。
- **P0**：① 报价后无出口；② **全链路零通知**（无 mail/SMS/微信模板消息）。**P1**：③ 客户草稿不可改（只能取消重建）；④ 客户无注册/改密，重置密码唯一路径是 admin `PATCH /customer/customers/:id`；⑤ 微信仅 openid；⑥ 可用性门控在 access token TTL 内不校验（ADR 0011）。**P2**：⑦ 报价无版本、`expiresAt` 选填；⑧ 过期仅派生展示态，**全仓无调度**（无 `ScheduleModule`/`@Cron`）→ 需人工置 `expired`。
- **取消的审计人（ADR 0014）**：客户侧流转**显式**写 `updatedById = null`。⚠️ 陷阱：**省略**该键（`undefined`）会让 Prisma **保持原值** → 审计人仍指向上一个后台 User。不新增 `cancelledBy`。先提交后取消的单据**保留 `submittedAt`**。

## 询价单编号（改这块代码前必读）

**后缀是不透明随机 6 位十进制**（`INQ{YYYYMM}-{6位}`），动机是**观感**，**不是防枚举**（编号从不作路由键、不跨客户可见、不参与排序、无按单号查询入口）。决策见 **ADR 0018**（重开触发：月单量逼近 10⁵，或新增「按单号查询/分享」入口）。

- **生成方不读库、不加锁**：`nextInquiryNo(prefix)` 只做 `randomInt` + `padStart`；唯一性靠唯一约束，冲突由调用方重试循环（上限 **5**）处理，重试必须**重新生成**候选值。
- ⚠️ **唯一没退休的不变量：事务内重试必须经保存点**。P2002 后裸 catch 重试必然得 `25P02`，且会用 `25P02` 盖掉真因。唯一实现是 `InquiriesService.writeInSavepoint`。**见 `25P02` 先找被吞掉的那个错，别查连接层。**
- **已随机制整体退休**（只对"顺序推导"成立）：advisory 锁、`MAX(regexp_replace(...))` 数值序推导、锁/推导/写入的串行化顺序。
- **量级边界**：期望重试 ≈ N²/(2·10⁶) → 10³ 约 0.5 次/月、10⁴ 约 50 次/月。**后缀不承载语义**，顺序与统计一律用 `createdAt`。回滚旧代码时旧逻辑会把随机后缀当序号 → 可能生成 7 位（不崩、仍唯一），故共存窗口宜短。
- 常量：`INQUIRY_NO_PREFIX` 是前缀真值源、`INQUIRY_NO_SUFFIX_LENGTH/MIN/MAX` 定义位宽与域；**`INQUIRY_NO_FORMAT` 已删**（date-fns 风格格式串，本仓无 date-fns，出处是未落地设计稿——曾误导我一整轮）；`INQUIRY_NO_SEQ_LENGTH` 已更名 `..._SUFFIX_LENGTH`。
