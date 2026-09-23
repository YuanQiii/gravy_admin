# MEMORY.md — gvray 项目长期笔记

> 逐日流水见同目录 `YYYY-MM-DD.md`（证据链在那里）；本文件只留**跨会话仍要用的结论**。
> 状态型事实（什么已修 / 什么待确认）的唯一家是 `AGENTS.md`「已知缺陷与待确认」，此处不复制。

## 流水线与文档体系

- **openspec：无在途变更**（2026-09-23 末次归档 `retire-wayfinder`，即 ADR 0019 的落地；此前为 `randomize-inquiry-no-suffix`）。**archive 43 个；`specs/` 10 目录 / 13 规格**。终验：`validate --specs` 13 passed · `docs:check` **39** 文件 passed。⚠️ **归档 ≠ 生产生效**，代码是否落地需另核。
- 流水线手册＝项目级 skill `.workbuddy/skills/openspec-issue-sweep/`（含 `references/archive-playbook.md`）。**项目级 skill 无法经 Skill 工具加载，直接 `Read` SKILL.md。**
- 归档坑：① `validate --strict` 要求 MODIFIED 承载原 Requirement 的**全部** Scenario → 纠正文档里的错误主张用 **REMOVED + ADDED**（换新名），别就地改写；② 同一 Requirement 被多个未归档变更改写时，**后归档者要把 delta 重放到合并后的主规格上**；`archive -y` 每次只报第一个冲突，循环修到成功。
- **三层载体**：`AGENTS.md`（自动加载入口，≤200 行）> `.agents/project/`（**唯一**语料目录，9 篇纯规范，单篇 ≤100 行）> 源码 / Swagger（冲突以源码为准）。根 `CLAUDE.md` 仅一行 `@AGENTS.md`，禁止复制内容。
- **单一所有者**：状态＝`AGENTS.md`「已知缺陷与待确认」· 术语＝`CONTEXT.md`（不记状态与实现细节）· 决策＝`docs/adr/` · 行为契约＝`openspec/specs/` · 路由表＝`AGENTS.md` 那一张表（`docs/README.md` 是 Diátaxis 索引，另一个轴）。语料不得复述根文件规则；**改根文件规则时 grep 语料是否也写着同一句**。
- 🚫 **wayfinder 机制已于 2026-09-23 退役并删除**（`wayfinder/` 5 个文件已删，全文在 git 历史 `9e8fe74`）。**专题规划的唯一机制是 openspec**：契约落 `openspec/specs/`、在途走 `openspec/changes/`、归档 `changes/archive/`。决策与**禁止重开项**（无状态 AT / 非 mall 端修复）见 `docs/adr/0019-retire-wayfinder-in-favour-of-openspec.md`。**不得再建同类"第二张地图"。**
- ⚠️ **wayfinder 四个 ticket 的前提全部过期**（不只 T01/T02）：T03 三问（埋点位、收藏校验码、列表是否过滤失效 filter）均已被代码回答；T04 四问中三问已落地（受信代理由 `packages/core/src/core/client-ip.resolver.ts` **只认 `req.ip`** 承担）。**教训：ticket/ADR 里的"待定"先 grep 代码核对**，本仓连续 4 个 ticket 都是"代码跑在前面、清单滞后"。
  - 其中一条定案还**与 map 的预设相反**：失效 filter 不被过滤，而是**保留 + 派生 `filterAvailable` 供前端置灰**（"不静默丢失"，见 `customer-activity.service.ts:166-169`/`:285-288`）。
- ⚠️ **`AGENTS.md` 已顶到 200 行上限、零余量**（2026-09-23 实测）。**再往根文件加内容前必须先做 ADR 0017 已预告的下沉**（「已知缺陷与待确认」整节 → 语料篇），否则违反 `constraint-docs` 规格。规模红线表已更新：常读核心 **1099 行**（≤1200）。
- ⚠️ `.github/CODEOWNERS` 的 `hermes/` 死规则**已删**，并新增 `openspec/specs/  @gvray`。**`wayfinder/` 未在 CODEOWNERS 内**（spec 只要求 AGENTS.md / .agents/ / docs/adr/ / docs/experience/）→ 删它不触发评审。
- ✅ **admin 的 IP 伪造面已修**（2026-09-23）：`apps/admin/src/modules/auth/auth.service.ts` 原私有 `getClientIp` 无条件按 `x-forwarded-for → x-real-ip → x-client-ip → x-cluster-client-ip` 取头且用于登录 IP 记录 → 已删除该实现与悬空接口 `RequestWithHeaders`，改用 core 的 `clientIpResolver`。该文件 eslint 903 → **885** error。
- 根文件里标 **⚠️ 未机器强制** 的规则 4 条：自增 `id` 不外露、权限码不硬编码、`core → domain` 无守卫、`$transaction` 判据。
- `pnpm docs:check`（零依赖）查四类：相对链接可达 / 文档提到的命令真实存在 / 无指向根文件的 `§` / 语料目录无 `README.md`。**改名或移动目录后必须重算相对链接深度**（扩围曾一次抓到 13 条死链）。覆盖缺口：`openspec/` 与 `.workbuddy/` 不在检查范围内。
- **本仓 markdown 不受 formatter 管辖** → 不要擅自格式化 md。**`file:///` 式绝对路径是反复出现的缺陷形态**，见到就改。

## 仓库事实校正

- 🚨 **凭据泄露面（2026-09-23 目录审计实测复核，高危未修）**：
  - **远端确为公开**：`gvray/gvray-admin` 与 `YuanQiii/gravy_admin` 无鉴权 `curl` 均 **HTTP 200**（此前只是推断，现已实测）。
  - `JWT_SECRET` 四处（根/admin/mall 的 `.env.production` 与各自 `.env.development`）**完全相同**，指纹 sha256 前 12 位 `c16ffb94169a`；**长度仅 15、去重字符 11、字符集 `[a-z0-9-]`** → 人工输入风格，非随机密钥。只删文件不够（历史已随公开仓库分发），**必须轮换**。
  - ⚠️ 纠正旧表述"`POSTGRES_PASSWORD` 已分离"——**分离 ≠ 安全**：`.env.production` 三处实测 `sha256 = 5e884898da28` 即明文 **`password`**；`.env.development` / `.env.test` 实测 `sha256 = e3b0c44298fc` 即**空值**。且 `docker-compose.yml` 用 `${POSTGRES_PASSWORD:-password}` 兜底 → 忘配也照样起容器。
  - 次生：`apps/mall/.env.production` 与 admin 的 `DATABASE_URL` **完全一致**（同库 `gvray_admin` + 同 `postgres` 超管账号）→ 违反最小权限。
  - `.dockerignore` **只排除 `.env` 与 `.env.*.local`**，未排除已入库的 `.env.{development,production,test}`；`Dockerfile:33` / `Dockerfile.mall:29` 的 `COPY . .` 会带进构建上下文与层缓存（runner 是白名单 COPY，**当前不进最终镜像**，但只差一次改动）。
- 🚨 **`pnpm openspec:sync-skills -- --prune` 会删除手写资产**（2026-09-23 读源码发现，未触发）：`scripts/sync-openspec-skills.ts` 按 **`openspec-` 前缀**判定 stale，而手写的 `.workbuddy/skills/openspec-issue-sweep/`（含 `references/archive-playbook.md`）只存在于目标侧、源 `.trae/skills/` 里没有 → 不加 `--prune` 每次都会把它误报为 "stale 并建议删除"，加了就 `rmSync` 整个目录。修法：改用**显式白名单**（不是前缀匹配）。**在修好前不要跑 `--prune`。**
- **16.6 MB / 168,823 行业务数据 dump 已入库**：`prisma/scripts/migrate_af_eqm_to_gvray.sql`（六表全量 pg_dump：brands/catalogs/filter_types/filters/equipment/equipment_filters）。`.dockerignore` 已排除 `prisma/scripts`，**git 侧没有** → 公开仓库下业务数据可见 + 历史体积不可回收。
- **Node 版本三处不一致**：`Dockerfile` / `Dockerfile.mall` 的 `ARG NODE_VERSION=20`、CI workflow 的 `node-version: 22`、**无 `.nvmrc`**、`package.json` 无 `engines`。审计报告（只读）见 `reports/dir-structure-audit-20260923.md`（`reports/` 已 gitignore）。
- **级联是 DB 级的**：schema 未声明 `relationMode`（Prisma 默认 `foreignKeys`），`0_init/migration.sql` 建有真实 `FOREIGN KEY`。

## git / 凭据 / 换行 / 门禁（动 git 前先读）

- 🚨 **本工作区的 `git rm` 会清空该文件所在的整个目录**（受控探针复现三次，曾三次清空 `docs/`）→ 一律 `rm <file>` + `git add -A <dir>`；恢复用 `git checkout -- <dir>`（未提交改动会丢）。同源问题：`git switch -c` 会造"未出生分支"。**批量文件操作先小步验证再全量执行。**
- 推送目标＝`YuanQiii/gravy_admin`（拼写 **gravy**，凭据对它全权限）；上游 `gvray/gvray-admin` 本机只读（push 一律 403）。**无 SSH key** → 只能 HTTPS。⚠️ **`main` 无上游跟踪**（`@{upstream}` 不存在）→ 推送要 `git push -u origin main` 或显式写目标。
- 🛠 **拆提交后必须"逐提交"验证门禁，不能只看 HEAD**：多笔提交若把「新增文件」与「引用它的文件」分到不同笔，中间那些笔的树会死链（本仓 `AGENTS.md` / ADR / 经验库互相链接，`docs:check` 会红）。判据是**链接依赖**：新增 ADR 要与其全部引用同笔。验证技法：
  `for c in <sha...>; do d="$TEMP/gvray-$c"; rm -rf "$d"; mkdir -p "$d"; git archive "$c" | tar -x -C "$d"; (cd "$d" && node scripts/check-docs.mjs | tail -1); rm -rf "$d"; done` → 每笔都应 `All passed`。
- **本仓提交粒度**：按关注点分笔（历史即 `chore` / `docs(scope)` / `feat(x)!` / `fix(scope)`），**不把安全修复与机制变更揉在一笔**。提交信息用中文，`type(scope): 描述` 只保留英文术语；body 写「为什么 + 复测数字」。
- **代理：不信环境变量，先实测**（4780 / 3390 失效，**7897 一直可用**）→ 显式 `git -c http.proxy=http://127.0.0.1:7897 <cmd>` / `curl -x http://127.0.0.1:7897`。git 经代理**偶尔**握手失败或断连，**重试一两次即成功**，别改 remote / TLS。
- **CI 已跑通**：`ci.yml`（typecheck×4 + test + lint-ratchet）+ `docs-check.yml`（**必须独立成文**，否则 `ci.yml` 的 `paths: ["**","!**.md"]` 会把文档检查一起跳过）。
- **棘轮两条判据**：① **改动集**——push 时取合并提交 `^1..merge`，无 merge 且文件数 >50 退回 `sha^1..sha`（用 `event.before..sha` 会把积压提交整批计入，首跑必红）；② **判据**——**逐文件**对比基线：fmt 只卡「基线合规→现在不合规」+ 新文件，lint 只卡 error 数上升；比较前一律 `tr -d '\r'`。
- ⚠️ **在"清单文件"里新增单测要写强类型写法**（结构化断言 `as unknown as {...}`、调用记录写进有类型的闭包），否则 error 数上升、棘轮判红。
- ⚠️ **`eslint --stdin` 做基线对比必须真的把内容管进去**（漏了会读空输入、**静默返回 0**，得出"两边都是 0"的假结论）。
- **换行判定只用 `git ls-files --eol`**（索引 `i/lf`，工作区 19 个 `w/crlf`）→ Windows 上 `prettier --check` 报「全文件不合规」是**假阳性**，CI 看不到。不要用 `git cat-file -p :path` 判断。
- **本机环境坑**：`pnpm` 在 Git-Bash 崩 → `node "C:/nvm4w/nodejs/node_modules/corepack/dist/pnpm.js" <args>`；**没有 `find`**（用 shell 通配）；`sort -u` 会调到 `sort.exe`（用 `awk "!seen[$0]++"`）；`/tmp` 不可靠 → 用 `$TEMP`；`node_modules` 里可能已有同版本 formatter；**kill `npm ci` 会毁掉半个 `node_modules`**（安装残缺 ≠ 仓库缺陷）。
- **`openapi/` 是 gitignored 生成物** → 不进提交、`git diff` 看不到；导出须**显式指定地址**（`--admin http://127.0.0.1:3002 --mall http://127.0.0.1:3001`）——**3000 端口常被 mall 占用**，用默认参数会把 **mall 的契约写进 `admin.json`**。核对 `curl --noproxy '*' <port>/api-json` 的 `info.title`。起两个应用时 `nest start` 必须放进**不结束的后台任务**（`... & ... & wait`）；`curl` 到 127.0.0.1 要 `--noproxy '*'`，node 的 `fetch` 不走代理。**导出基线（2026-09-23 实测）：admin 123 路径 / 126 schema、mall 28 路径 / 19 schema**（title 分别为「GVRAY Admin 企业级后台管理系统」/「GVRAY Mall API」）—— 下次导出拿这两个数与 title 做回归。前端联调切片见 `openapi/inquiry-frontend.md`（与产物同生命周期，不入库）。

## 经验（"教训型"知识）该放哪 —— 先分流，再谈位置

主要矛盾不是换名字，是**很多条目压根不该写成文档**：

| 判据 | 去向 | 先例 |
| --- | --- | --- |
| 违反它，机器能查出来 | 配置 / lint / `.gitattributes` | `*.sh text eol=lf` |
| 是不变量 / 顺序断言 | 测试名、契约测试 + 清单常量 | `access.guard.spec.ts` |
| 是"为什么这样 / 刻意如此" | 代码注释 | `access.guard.ts:35` |
| 是被否决的方案 + 触发条件 | `docs/adr/` | ADR 0011、0016 |
| 只在人操作时有用（部署/排查顺序） | `docs/` 的 how-to | `deployment.md` |
| 以上都不是 | `docs/experience/` | 隐式 realm 边界 |

**形态先于位置**：同一内容可落在文档 / skill / 测试 / 注释 / 配置，**选错形态的代价大于选错位置**（1102 行的 `ai-engineering-playbook.md` 本该是 skill，已删，可取回 `git show 56b0d0d:docs/ai-engineering-playbook.md`）。判据：只对「下一个项目/会话」有用 → skill；只对本仓当前形态有用 → 文档；能机器检查 → 配置/测试。**坑清单必须能"退休"**（被机制取代就删，记一行"已由 X 取代"）。
⚠️ **用 `head` 截断搜索结果后不得下"不存在"的结论**——曾据此误报 `docs/ai-*.md` 零 inbound link。
⚠️ **别用"文件数"判断目录空不空**（2026-09-23 误判 `docs/experience/` 为空壳）：本仓多处刻意用**少量长文件**承载内容（`docs/experience/` 3 个文件 = 30 条踩坑 + 7 条模式；`README:35` 明写"这个规模不该拆成一坑一文件"；`.agents/project/` 9 篇 ≤100 行）→ **文件数在本仓是误导性指标**。判"空 / 没用 / 零引用"前必须读内容或 grep 核实。
**判定"某目录/文件能不能删"用三判据**（比直觉可靠）：**① 有没有人引用（grep 全仓，含 scripts/CI/package.json/specs）② 是不是在途工作 ③ 能不能重建**。先例：`wayfinder/`（T03/T04 open + spec 强制 `docs:check` 覆盖 → 不可删，收口后应归档而非删）· `.archify/`（零引用但 5 个 `.json` 是手写图定义、不可重建 → 只删 `*.visual-check.*`）· `.claude/`（两个空目录 → 可删，但根 `CLAUDE.md` 是另一文件要留）· `docs/experience/`（受 3 条 spec 约束 → 不可删）。

## 业务领域（回答业务问题的基准）

GVRAY 是**滤清器（Filter）选型 + 询价（RFQ）平台**，不是「商品→购物车→下单支付」电商。`apps/mall` 是**纯后端 API**（无前端页面），客户侧界面在仓外（微信生态为主）。

- 主线：`Equipment` ↔ `Filter` 经 `EquipmentFilter` 建**适配兼容矩阵** → 客户按设备找到适配滤清器 → 收藏 / 浏览 → **发起询价单** → 提交 → 后台报价。**无 Order / Cart / Payment / Shipment 模型。**
- `Customer`（客户域）与后台 `User` 是**两套独立身份**（硬边界）。Mall **不提供自助注册、不提供改密端点**（负向契约由 `customer-auth.routes.spec.ts` 表驱动强制）。
- 可见性三分流（`base.service.ts` 的 `isB2cVisibility`）：`anonymous` / `b2c`（预留，同 anonymous）/ `admin`；非 enabled 记录对 B2C 抛 **404 而非 403**（不暴露存在性）。
- **闭环止于「报价」**——定位是 RFQ 线索撮合，不是交易系统。状态机：`draft → submitted → quoted → expired`，另有 `draft|submitted → cancelled`（终态），**`quoted`/`expired` 不可取消**；客户端点 `POST /inquiries/:id/submit` / `/cancel`；报价入口 `PATCH /inquiry/inquiries/:id/status` 置 `quoted`（DTO 强制必填 `expiresAt`）。
- **P0**：① 报价后无出口（`quoted → expired` 是唯一后继）；② **全链路零通知**（无 mail/SMS/微信模板消息；`Notice` 是后台 User 内部公告）。
- **P1**：③ 客户草稿不可改（DTO 强制 1–50 条明细，无 PATCH 端点）→ draft 只能取消重建；④ 客户无注册/改密/资料维护，重置密码唯一路径是 admin `PATCH /customer/customers/:id`；⑤ 微信仅 openid，unionid 待接入；⑥ 可用性门控在 access token TTL 内不校验（ADR 0011 决策 3）。
- **P2**：⑦ 报价无版本、`expiresAt` 选填（不填 = 永久）；⑧ 过期仅派生展示态，**全仓无调度**（无 `ScheduleModule`/`@Cron`）→ 需人工置 `expired`。
- **取消的审计人与时间戳（2026-09-23 定案，ADR 0014 补充决定）**：客户侧流转**显式**写 `updatedById = null`（B2C 无后台审计人，与 `createForCustomer` 的 `createdById: null` 同口径）。⚠️ 陷阱：**省略**该键（`undefined`）会让 Prisma **保持原值**，于是客户操作之后审计人仍指向上一个后台 User —— 一个语义错误的审计人。**不新增 `cancelledBy`**，触发条件＝运营需要按取消来源统计/追溯取消争议。先提交后取消的单据**保留 `submittedAt`**（时间戳＝事件历史，不是状态镜像）。

## 询价单编号（2026-09-23 改定，改这块代码前必读）

**后缀是不透明随机 6 位十进制**（`INQ{YYYYMM}-{6位}`，域 `[000001,999999]`），动机是**观感**（顺序号会让客户读出"当月第几单"），**不是防枚举**——编号从不用作路由键、不跨客户可见、不参与排序、无按单号查询入口。决策全文 **ADR 0018**（触发重开：月单量逼近 10⁵，或新增「按单号查询/分享」入口）。

- **生成方不读库、不加锁**：`nextInquiryNo(prefix)` 只做 `randomInt` + `padStart`；唯一性由 `inquiryNo` 唯一约束强制，冲突由调用方的重试循环（上限 **5**）处理，重试必须**重新生成**候选值。
- ⚠️ **唯一没有退休的不变量：事务内重试必须经保存点**。P2002 后裸 catch 重试必然得 `25P02`（一条失败语句把事务推进 aborted 态，Prisma 交互式事务不回滚到保存点），且会用 `25P02` 盖掉真因。唯一实现是 `InquiriesService.writeInSavepoint`。**见 `25P02` 先找被吞掉的那个错，不要查连接层。**
- **已随机制整体退休**（只对"顺序推导"成立，别再照旧描述办事）：advisory 锁（键为 prefix）、`MAX(regexp_replace(split_part(...)))::int` 数值序推导、锁/推导/写入的串行化顺序。
- **量级边界**：期望重试 ≈ N²/(2·10⁶)（N＝月单量）→ 10³ 约 0.5 次/月、10⁴ 约 50 次/月、10⁵ 逼近上限。
- **后缀不承载语义**：顺序与统计一律用 `createdAt`。回滚到旧代码时，旧逻辑会把随机后缀当序号参与 `MAX` → 可能生成 7 位后缀（不崩、仍唯一），故共存窗口宜短。
- 常量：`INQUIRY_NO_PREFIX` 是前缀真值源、`INQUIRY_NO_SUFFIX_LENGTH/MIN/MAX` 定义位宽与域；**`INQUIRY_NO_FORMAT` 已删**（date-fns 风格格式串，而本仓无 date-fns，出处是 archive 里一份未落地设计稿——它曾把我误导过一整轮）；`INQUIRY_NO_SEQ_LENGTH` 已更名 `INQUIRY_NO_SUFFIX_LENGTH`。
