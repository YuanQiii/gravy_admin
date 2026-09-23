# MEMORY.md — gvray 项目长期笔记

> 明细见同目录 `YYYY-MM-DD.md`（逐日流水，**证据链在那里**）；本文件只留**跨会话仍要用的结论**，写之前先问「这条结论下次还要用吗」。
> 状态型事实（什么已修 / 什么待确认）的唯一家是 `AGENTS.md` 的「已知缺陷与待确认」，本文件不复制。

## openspec 流水线

- **无在途变更**（2026-09-21 清空 17 个积压；2026-09-22 归档 2 个文档类变更；**2026-09-23 归档 `randomize-inquiry-no-suffix`**——询价单编号后缀改为随机）。**archive 共 41；`openspec/specs/` 10 个顶层目录 / 13 个规格。** 终验：`validate --specs` 13 passed · `docs:check` 44 文件 All passed。
- ⚠️ **归档 ≠ 在生产生效**：`archive` 只把 delta 合并进 `openspec/specs/`，代码是否落地需另行核实。
- 完整流水线经验是项目级 skill `.workbuddy/skills/openspec-issue-sweep/`（含 `references/archive-playbook.md`：归档 / delta 重放手册 + 8 条实证坑）。**项目级 skill 无法经 Skill 工具加载，直接 `Read` 它的 SKILL.md。**
- `validate <change> --strict`：`## MODIFIED Requirements` 必须承载原 Requirement 的**全部** Scenario，否则报 "MODIFIED omits scenario(s)"。→ **纠正文档里的错误主张用 `REMOVED + ADDED`**（换新名），不要就地改写；RENAMED + MODIFIED 已试过、放弃。
- **同一 Requirement 被多个未归档变更改写时，后归档者必须把 delta 重放到合并后的主规格上**（以合并后的 Requirement 块为基底，只叠加自己的约束句/场景；在旧 delta 上补场景会让其他变更的文本回退）。`archive -y` 每次只报第一个冲突，循环修到成功。
- `openspec new change` 目录已存在即失败（不覆盖）；子代理被中断可能留下空壳目录，先查 `.openspec.yaml`。delta 路径 `openspec/changes/<name>/specs/<capability>/spec.md`，capability 须是 `openspec/specs/` 下已有目录名或新引入的 kebab-case。

## 仓库事实校正

- 🚨 **`JWT_SECRET` 生产与开发未分离（2026-09-22 实测，高危，未修）**：根 / `apps/admin/` / `apps/mall/` 三处 `.env.production` 的 `JWT_SECRET` 与各自 `.env.development` **相同**（`POSTGRES_PASSWORD` 已分离）；另有 **9 个 `.env.*` 已入库**；远端 public ⇒ 生产 token 可被伪造。**只删文件不够（git 历史在），必须轮换密钥。**
- **级联是 DB 级的**：schema **未声明** `relationMode`（Prisma 默认 `foreignKeys`），`0_init/migration.sql` 建有真实 `FOREIGN KEY`。旧审计的「P0-1 未修」已过期（`AGENTS.md:55` 已订正）。

## 约束文档体系（改文档前先读）

- **三层载体**：`AGENTS.md`（自动加载入口，~200 行，红线 ≤200）> `.agents/project/`（**唯一**语料目录，9 篇纯规范）> 源码 / Swagger / OpenAPI（冲突以源码为准）。根 `CLAUDE.md` 只有一行 `@AGENTS.md`，**禁止复制内容**。
- **红线**：常读核心 ≤1200 行 · 单篇语料 ≤100 行 · 根文件 ≤200 行 · 包级 `AGENTS.md` 20–80 行。**不算文档**：`openspec/changes/archive/`、`reports/`、`dist/`、`openapi/`、`logs/`。
- **单一所有者**：状态＝`AGENTS.md`「已知缺陷与待确认」（每条带**复核方式**）· 术语＝`CONTEXT.md`（不记状态与实现细节）· 决策＝`docs/adr/` · 行为契约＝`openspec/specs/` · 路由表＝`AGENTS.md`「按需阅读与同步更新」**只此一张**（`docs/README.md` 是 docs 层 Diátaxis 索引，另一个轴，合法）。**语料不得复述根文件的规则**；**改根文件规则时必须 grep 语料是否也写着同一句**（`architecture.md` 曾长期留着已被 `AccessGuard` 取代的守卫写法）。
- 根文件里标 **⚠️ 未机器强制** 的规则共 4 条（自增 `id` 不外露、权限码不硬编码、`core → domain` 无守卫、`$transaction` 判据）——改它们时没有 lint 会拦。
- **本仓 markdown 不受 formatter 管辖**（`format` glob 只含 `apps/**`、`packages/**`、`test/**` 的 `.ts`）→ 不要擅自格式化 md。
- `scripts/check-docs.mjs` / `pnpm docs:check`（零依赖）查四类：①相对链接可达 ②文档提到的命令真实存在 ③无指向根文件的 `§` 指针 ④语料目录不得有 `README.md` 索引。**覆盖 43 文件**＝根 + 语料（递归）+ 目录级 `AGENTS.md` + `extraDirs=['docs','wayfinder']`。⚠️ `extraDirs` 与 `CORPUS_CANDIDATES` 必须分开。**扩围当场抓到 13 条死链** → **改名/移动目录后必须重算相对链接深度**。
- **已知覆盖缺口（未处理）**：`docs-check.yml` 的 paths 与 `extraDirs` 都**不含 `openspec/` 与 `.workbuddy/`** → 提案与记忆文件里的相对链接没有自检在看。
- **`file:///` 式绝对路径是本仓反复出现的缺陷形态**，见到就改。

## git / 凭据 / 换行 / 门禁（动 git 前先读）

- 🚨 **本工作区的 `git rm` 会清空该文件所在的整个目录**（受控探针复现三次，曾三次清空 `docs/`）→ **一律 `rm <file>` + `git add -A <dir>`**；恢复 `git checkout -- <dir>`（未提交改动会丢，改完立刻 commit）。同源问题：`.git` 异常（`switch -c` 造未出生分支）。**批量文件操作先小步验证再全量执行。**
- 远端 `gvray/gvray-admin` 是 public、本机凭据只读（GCM 用户 `YuanQiii`，push 一律 403）。**推送目标 = `YuanQiii/gravy_admin`**（拼写 **gravy**，凭据对它全权限）。remote：`origin` fetch 指上游、**push 指 `YuanQiii/gravy_admin`**。**无 SSH key** → 只能 HTTPS。
- **代理**：环境变量端口每次会话都可能变且常失效（4780/3390 失效，**7897 一直可用**）→ 显式指定 `git -c http.proxy=http://127.0.0.1:7897 <cmd>` · `curl -x http://127.0.0.1:7897`。git 经代理**偶尔**握手失败/断连，**重试一两次即成功**，不要改 remote / TLS。
- **CI 已在远端跑通**：`ci.yml`（typecheck×4 + test + lint-ratchet）+ `docs-check.yml`（独立成文：`ci.yml` 加了 `paths: ["**","!**.md"]` 后整份不跑，会连文档检查一起跳过）。
- **CI 棘轮两条判据**：① **改动集**——push 时在范围内找合并提交取 `^1..merge`；无 merge 且文件数 >50 退回 `sha^1..sha`。**用 `event.before..sha` 全量算会把积压提交整批计入**（首次实测 828 文件），首跑必红；`event.before` 全 0 SHA 须特判。② **判据**——**逐文件**对比基线：fmt 只卡「基线合规→现在不合规」+ 新文件（基线本就不合规的**跳过**）；lint 只卡 error 数上升。比较前一律 `tr -d '\r'`。
- ⚠️ **在"清单文件"里新增单测要写成强类型写法**（不用 `any`、不用无 `await` 的 `async` 箭头），否则 error 数上升、棘轮判红（本仓 spec 既有 `as any` + `jest.fn` 写法会让新用例各报几条 `no-unsafe-*`/`require-await`，实测一次 +29）。改用结构化断言 `as unknown as { 方法: 签名 }`、把调用记录写在**有类型的闭包**里（实测该文件 182 → 165）。
- ⚠️ **`eslint --stdin` 做基线对比必须把内容真的管进去**（`< file` 或 `|`），漏了会读到空输入、**静默返回 0**，得出"两边都是 0"的假结论。别用 `git show HEAD:path` 直接喂管道——**本机它带 CR**。
- **换行判定只用 `git ls-files --eol`**（439 个 `.ts` 索引 `i/lf`，19 个工作区文件 `w/crlf`）→ `prettier --check <工作区文件>` 在 Windows 报「全文件不合规」是**假阳性**，CI 看不到。**不要用 `git cat-file -p :path` 判断**（实测与 `--eol` 相反）。
- **本机环境坑**：`pnpm` 在 Git-Bash 崩 → `node "C:/nvm4w/nodejs/node_modules/corepack/dist/pnpm.js" <args>`；**没有 `find`**（用 shell 通配）；`sort -u` 会调到 `sort.exe`（用 `awk "!seen[$0]++"`）；`/tmp` 不可靠 → 用 `$TEMP`；大依赖树 `npm install` 会停滞，**kill `npm ci` 会毁掉半个 `node_modules`**（安装残缺，不是仓库缺陷）；`node_modules` 里可能已有同版本 formatter（如 `node_modules/prettier`）。
- **`openapi/` 是 gitignored 的生成物**（`.gitignore:157`）→ 不进提交、**`git diff` 里看不到它**（别据此判断"没生成"）；导出要**显式指定地址**：`node node_modules/ts-node/dist/bin.js scripts/export-openapi.ts --admin http://127.0.0.1:3002 --mall http://127.0.0.1:3001`。⚠️ **本机 3000 端口常被 mall 占用（不是 admin）**，用默认参数会把 **mall 的契约写进 `admin.json`**，而脚本只校验 JSON 结构、不会察觉。核对：`curl --noproxy '*' http://127.0.0.1:<port>/api-json` 看 `info.title`。
- **起两个应用做导出时，`nest start` 必须放在不结束的后台任务里**（`... & ... & wait`）：后台命令一旦结束，其子进程会被回收——先前的 `(... &)` + `sleep` 写法会让应用随任务一起死，导出报 `fetch failed`。就绪可用 `curl --noproxy '*'` 轮询 `/api-json`。另：`curl` 到 127.0.0.1 会走代理（要 `--noproxy '*'`），node 的 `fetch` 默认不走代理。

## 经验（"教训型"知识）该放哪 —— 先分流，再谈位置

主要矛盾不是换名字，是**很多条目压根不该写成文档**：

| 判据 | 去向 | 先例 |
| --- | --- | --- |
| 违反它，机器能查出来 | 配置 / lint / `.gitattributes`，**不写文档** | `*.sh text eol=lf` |
| 是不变量 / 顺序断言 | 测试名、契约测试 + 清单常量 | `access.guard.spec.ts` |
| 是"为什么这样 / 刻意如此" | 代码注释 | `access.guard.ts:35` |
| 是被否决的方案 + 触发条件 | `docs/adr/` | ADR 0011、0016 |
| 只在人操作时有用（部署/排查顺序） | `docs/` 的 how-to | `deployment.md` |
| 以上都不是 | `docs/experience/` | 隐式 realm 边界 |

**形态先于位置**：同一内容可落在文档/ skill / 测试 / 注释 / 配置，**选错形态的代价大于选错位置**（1102 行的 `ai-engineering-playbook.md` 形态本该是 skill，已删，可取回 `git show 56b0d0d:docs/ai-engineering-playbook.md`）。判据：只对「下一个项目/会话」有用 → skill；只对本仓当前形态有用 → 文档；能机器检查 → 配置/测试。**坑清单必须能"退休"**（被机制取代就删并记一行"已由 X 取代"）。

⚠️ **用 `head` 截断搜索结果后不得下"不存在"的结论**——曾据此误报 `docs/ai-*.md` 零 inbound link。

## 业务领域（回答业务问题的基准）

GVRAY 是**滤清器（Filter）选型 + 询价（RFQ）平台**，不是「商品→购物车→下单支付」电商。

- 主线：`Equipment` ↔ `Filter` 通过 `EquipmentFilter` 建**适配兼容矩阵**；客户按设备找到适配滤清器 → 收藏/浏览 → **发起询价单** → 提交 → 后台报价（`draft → submitted → quoted → expired`）。
- `Customer`（客户域）与后台 `User` 是**两套独立身份**（硬边界）。账号只两类：admin customers 模块创建、微信静默登录自动建号；**Mall 不提供自助注册、不提供改密端点**（负向契约由 `customer-auth.routes.spec.ts` 表驱动强制：`/auth` 已注册路由必须恰好等于 `public-routes.ts` 清单）。
- **无 Order / Cart / Payment / Shipment 模型。**
- 可见性三分流（`base.service.ts` 的 `isB2cVisibility`）：`anonymous` / `b2c`（预留，同 anonymous）/ `admin`；非 enabled 记录对 B2C 抛 **404 而非 403**（不暴露存在性）。
- `apps/mall` 是**纯后端 API**（无前端页面），客户侧界面在仓外（微信生态为主）。

**闭环止于「报价」**——定位是 RFQ 线索撮合，不是交易系统。

- 已闭环：选型浏览 → 登录 → 收藏·地址 → 询价创建→提交 → 后台报价（服务端派生 `subtotal`/`totalAmount`）→ 客户可见价与 `isExpired`。报价入口 `PATCH /inquiry/inquiries/:id/status` 置 `quoted`（可选 `expiresAt`）。
- **P0**：① 报价后无出口（`quoted → expired` 是唯一后继，schema 无 Order/Payment/Shipment）；② **全链路零通知**（无 mail/SMS/微信模板消息；`Notice` 是后台 User 内部公告）。
- **P1**：③ 客户草稿不可改（DTO 强制 1–50 条明细，无 PATCH 端点）→ draft 只能取消重建；④ 客户无注册/改密/资料维护，重置密码唯一路径是 admin `PATCH /customer/customers/:id`；⑤ 微信仅 openid，unionid 待接入；⑥ 可用性门控在 access token TTL 内不校验（ADR 0011 决策 3）。
- **P2**：⑦ 报价无版本、`expiresAt` 选填（不填 = 永久）；⑧ 过期仅派生展示态，**全仓无调度**（无 `ScheduleModule`/`@Cron`）→ 需人工置 `expired`。

## 询价单编号的现状与唯一硬不变量（2026-09-23 改定，改这块代码前必读）

**后缀是不透明随机 6 位十进制**（`INQ{YYYYMM}-{6位}`，域 `[000001,999999]`），2026-09-23 由 `randomize-inquiry-no-suffix` 改定并归档。动机是**观感**（顺序号会让客户读出"当月第几单"），**不是防枚举**——`inquiryNo` 从不用作路由键、不跨客户可见、不参与排序、无按单号查询入口，枚举它拿不到任何东西。决策全文见 **ADR 0018**（含触发条件：月单量逼近 10⁵，或新增「按单号查询/分享」入口时重开）。

- **生成方不读库、不加锁**：`nextInquiryNo(prefix)` 只做 `randomInt` + `padStart`；唯一性由 `inquiryNo` 唯一约束强制，冲突由调用方的重试循环（上限 **5**）处理，重试必须**重新生成**候选值。
- ⚠️ **唯一没有退休的不变量：事务内重试必须经保存点**。P2002 后裸 catch 重试必然得 `25P02`（一条失败语句把事务推进 aborted 态，Prisma 交互式事务不回滚到保存点），且会用 `25P02` 盖掉真因。唯一实现是 `InquiriesService.writeInSavepoint`。**见 `25P02` 先找被吞掉的那个错，不要查连接层。**
- **已随机制整体退休**（只对"顺序推导"成立，别再照旧描述办事）：advisory 锁（键为 prefix、必须在读之前）、`MAX(regexp_replace(split_part(...)))::int` 数值序推导、锁/推导/写入的串行化顺序。编号相关代码里已 grep 不到 `pg_advisory_xact_lock`，`CONTEXT.md` 的该词条已删。
- **量级边界**：期望重试 ≈ N²/(2·10⁶)（N＝月单量）→ 10³ 约 0.5 次/月、10⁴ 约 50 次/月、10⁵ 逼近上限。这是"何时重开 ADR 0018"的判据。
- **后缀不承载语义**：顺序与统计一律用 `createdAt`。回滚到旧代码时，旧逻辑会把随机后缀当序号参与 `MAX` → 可能生成 7 位后缀（不崩、仍唯一，但位宽变了），故共存窗口宜短。
- 常量：`INQUIRY_NO_PREFIX` 是前缀真值源、`INQUIRY_NO_SUFFIX_LENGTH/MIN/MAX` 定义位宽与域；**`INQUIRY_NO_FORMAT` 已删**（date-fns 风格格式串，而本仓无 date-fns，出处是 archive 里 `2026-08-26` 的一份未落地设计稿——它曾把我误导过一整轮）；`INQUIRY_NO_SEQ_LENGTH` 已更名 `INQUIRY_NO_SUFFIX_LENGTH`。
