---
name: openspec-issue-sweep
description: gvray 仓库的 openspec 变更流水线经验：批量问题清单 → 逐项规划（proposal/design/tasks/delta）→ 审查回写 → 串行实施 → 按依赖序归档（含 delta 重放）。当用户要求处理 openspec 变更（propose/apply/archive）、提到业务审查问题清单、或归档时报 "MODIFIED omits scenario(s)" / "current spec contains scenario(s) not present" 类冲突时使用。
agent_created: true
---

# openspec-issue-sweep（gvray 变更流水线）

本仓库用 openspec 管理 NestJS monorepo 变更。每项问题走完整流水线：规划 → 实施 → 归档。本 skill 固化 17 项批量实践中验证过的流程与坑。

## 前置事实

- `openspec` 为全局 CLI；仓库根含 `openspec/` 即 root。命令：`new change / list / validate --strict / archive -y / validate --specs`。
- 变更四件套在 `openspec/changes/<name>/`：`proposal.md`、`design.md`、`tasks.md`、`specs/<capability>/spec.md`（delta）。capability 名必须是 `openspec/specs/` 下已有目录名（或新引入 kebab-case）。
- 台账在 `.workbuddy/memory/2026-09-16-mall-issue-sweep.md`（17 项状态 + 串行约束表）——动任何变更前先读它。

## openspec 技能文件的来源与更新（`.trae/` 已删除）

本仓的 7 个 `openspec-*` skill（explore / propose / apply / update / sync / archive / verify）**只存在于 `.workbuddy/skills/`，这里是唯一副本**。openspec CLI 没有 `workbuddy` target（`dist/core/config.js` 的 `AI_TOOLS` 里只有 `trae→.trae`、`codebuddy→.codebuddy`），所以升级 CLI 后要**在仓库外再生、再覆盖回来**：

```bash
mkdir -p "$TEMP/oss" && cd "$TEMP/oss" && openspec init --tools trae --no-animation
# 产出 .trae/skills/openspec-*（7 个）→ 覆盖到 <repo>/.workbuddy/skills/
```

- **别在仓库根跑 `openspec init`**——它会写 `openspec/config.yaml`。
- `openspec update` 对本仓已无作用：tool 靠**目录存在性**探测，报 `No configured tools found`。
- `openspec-issue-sweep`（本 skill）是**手写**的，不在再生产物里，覆盖时不要动它。
- 历史：`.trae/` 曾是镜像源，由 `scripts/sync-openspec-skills.ts` 同步到此处；该脚本按 `openspec-` 前缀判 stale，`-- --prune` 会**误删本 skill**。目录与脚本已于 2026-09-23 整体删除，"两份副本漂移"的风险随之消失。

## 流程

### 1. 规划（每项一个变更）

1. `openspec new change <name>`（目录已存在会失败——先检查 `.openspec.yaml` 是否存在；被中断的子代理可能留空壳目录）。
2. 写四件套；`tasks.md` 用 `- [ ]` 数字编号分组。
3. **先建串行约束表**：列出哪些变更改同一文件的同一段代码、哪些 MODIFIED 同一个 Requirement，排定顺序写入台账。这是后续归档不炸的前提。
4. `openspec validate <name> --strict` 必须通过。
5. **`## Purpose` 不属于 delta**：delta 只按 Requirement 匹配。要改 Purpose 就**直接编辑主规格**
   `openspec/specs/<capability>/spec.md`（artifacts 指令明确要求如此），并在 tasks 里留痕——
   否则后来者会以为 delta 带过去了。
6. **`MODIFIED` 还是 `REMOVED + ADDED`？** 判据是"Requirement 身份是否改变 + 原 Scenario 是否全部依然成立"：
   - 身份不变、场景全成立，只错了一处枚举 / 数值 / 措辞 → `MODIFIED`，整块承载**全部** Scenario。
   - 身份不变但**有场景的前提已不可达**（机制被替换、断言反过来）→ `REMOVED` 原名 + `ADDED` 新名，
     让不可达的场景自然淘汰。硬用 `MODIFIED` 会留下一处"名字与断言相反"的场景。
   - 同一次变更里 `REMOVED` + `ADDED` 可以并存（已实证）。

### 2. 实施（严格串行）

1. 按约束表顺序，一次一个变更：读 tasks → 逐项实现 → 门禁（单测 + e2e + build + `validate --strict`）→ 提交（conventional commits，中文正文）。
2. 每个变更提交后在 `tasks.md` 追加「实施记录」并勾选（含偏离任务字面的决策与理由）。
3. 门禁基线：全量单测（core/domain/mall/admin）、e2e（7 套件）、两应用 build。数字要记录（如 303/303、87 用例），便于下个变更对比回归。

### 3. 归档（按依赖序，见 references/archive-playbook.md）

1. 按「被依赖者先归档」排序；每次归档后对剩余变更跑 `validate --strict`，失败即重放。
2. 全部归档后 `openspec validate --specs` 必须全过。
3. 迁移类任务：数据库变更**必须用户显式确认**才应用（硬规则）；手写迁移 + `prisma migrate deploy`，应用前后各跑一次只读核查 SQL。

### 4. 实现先行落地时的对账变更（规格追实现）

线上故障常常"代码先修、规格后补"。这类变更的净新增物只有 delta：

1. `openspec new change <name>` → 四件套。**用 `openspec instructions <artifact> --change <name>` 读回硬性要求**
   （proposal 的 Capabilities 一节是 proposal ↔ specs 的契约；design 与 tasks 都阻塞在它后面）。
2. `tasks.md` 如实写「实现已先行落地 + 已验证」并勾选、附验证数字；「实施记录」里说明**哪些动作在提案之前
   就做了**、哪些偏离了原定范围（例如顺带修好的可达性问题）。
3. `MODIFIED` 里**可以顺手订正 Scenario 的 WHEN**，但 **Scenario 名必须保持不变**——改名会被校验器当成新增
   Scenario。前提已不可达的场景必须改掉（如"两个请求都会读到同一个最大值"在"先加锁再读取"下不成立），
   否则就是留一处会腐烂的断言。
4. `archive -y`：**若任务清单最后一段是"归档前核查"这类由归档自身完成的任务，会报
   `N incomplete task(s)` 警告并继续**——预期之内，归档后逐条补齐并追加「归档记录」。
5. 归档后核对「主规格 = delta」，别只看 exit code：
   `awk '/^### Requirement: <名>/,/^### Requirement: <下一条>/' openspec/specs/<capability>/spec.md` 取块，
   与 delta 的该块 `diff`（先 `sed 's/[[:space:]]*$//' | grep -v '^$'` 归一化）。
6. 归档含目录移动 → 本工作区有「`git rm` 会清空所在目录」的前科，**先整目录备份 `openspec/` 到仓库外**。

## 高频坑（全部实证过，勿再踩）

- **改关键文件（schema.prisma 等）禁止用 node 脚本 replace**：空白符不匹配会**静默失败**，且 `prisma generate` 照常成功、编译靠旧 client 通过——错误延迟暴露。用 Edit 工具，改完 `grep` 验证再 `prisma generate` + tsc。
- **但大块 delta（几十行 / 十余个 Scenario）同样别手抄**：从主规格**整块提取 + 锚点命中数断言 + 单点替换**，
  用脚本生成（Python 读 `newline=''` 保留原换行）；断言"锚点恰好命中 1 次"才写盘，不符即报错退出。
  这与上一条不矛盾：禁的是**锚点靠猜**的全文替换（失败是静默的），而"取块 + 计数断言"失败会显式报错。
  实测：66 行 / 11 个 Scenario 的 `MODIFIED` 一次生成即过 `validate --strict`，无需人工比对场景数。
- **归档前整目录备份 `openspec/` 到仓库外**（本工作区有 `git rm` 清空所在目录的前科）。归档后核对三件事：
  ① `validate --specs` 全过；② 主规格与 delta 的 Requirement 块归一化后 `diff` 为空；③ 被 `REMOVED` 的旧 Requirement 在主规格里计数为 0。
- **node 脚本改模块 DI 注册同样会静默失败**（锚点猜错），错误在 e2e 启动期才爆（`Nest can't resolve`）。模块结构类编辑用 Read + Write/Edit。
- **勾选任务时 sed 模式要含加粗标记**：tasks.md 里 `1.2 **归档前**核对…` 的 `**` 会让裸 sed 不匹配而静默漏勾。用 node 按行前缀匹配或 Edit。
- 原始 SQL 里 Prisma 列名是 **camelCase 带双引号**（未做 snake_case 映射）：写 `"unitPrice"` 不是 `unit_price`；表名看 `@@map`。
- 同一 spec 内多个用例共享 mock 时，断言调用次数前先 `mockClear()`（前用例泄漏调用记录）。
- 收集 Nest 路由元数据做契约测试：用 `Object.getOwnPropertyDescriptor(proto, name).value` 取处理函数（原型方法不是 descriptor）；`RequestMethod` 枚举 GET=0、POST=1。
- DTO query 数字字段必须 `@Type(() => Number)`（`transform: true` 下 query 是字符串，`@IsInt` 恒 400）。
- e2e 构造真实错误路径用 `mockRejectedValue(new Error(...))` + `setImmediate` 排空微任务，比 mock interceptor 更接近线上。

详细归档操作与 delta 重放手册：**读 `references/archive-playbook.md`**。
