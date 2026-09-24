## MODIFIED Requirements

### Requirement: 状态描述的唯一家与强制状态标注

已知缺陷与待人工确认项 SHALL 只写在语料 `.agents/project/known-defects.md`（根 `AGENTS.md` 只保留一行指针与路由表行），每条 SHALL 附复核方式（可执行命令或可检查路径）；修复后 SHALL 从该文件移除。`CONTEXT.md` 作为领域词典 SHALL NOT 记录状态或实现细节。未被机器强制的规则 SHALL 在根文件显式标注"未机器强制"；声称由机器强制的规则 SHALL 有实测触发证据（用故意违规的探针验证过）。

#### Scenario: 新增一条已知缺陷

- **WHEN** 发现一处尚未定性的缺陷
- **THEN** 该条写入 `.agents/project/known-defects.md` 并同时带"复核方式"一行，使读者可自行验证结论是否仍成立；根 `AGENTS.md` 的任务路由表存在一行指向该文件

#### Scenario: 依赖方向守卫的强制状态

- **WHEN** 规则声明"禁止 `@gvray/*/src` 深路径、packages 不得 import apps"由机器强制
- **THEN** 该声明有探针实测证据（在 `apps/` 与 `packages/` 各放一个违规文件，eslint 报 `no-restricted-imports`），且该规则确实在 lint 的执行范围内

#### Scenario: 无机器强制的规则被标注

- **WHEN** 某条规则只有约定而无 lint 或自检拦截（如"不暴露自增 `id`""权限码不硬编码"）
- **THEN** 根文件中该条显式标注"未机器强制"，使读者不会误以为有护栏

### Requirement: 经验层的内容类型与条目退休

`docs/experience/` SHALL 只收纳"过去时"的经验，且 SHALL 保持**平铺**：库自身一个 `README.md`，两个桶各一个文件——踩坑 `pitfalls.md`、可复用模式 `patterns.md`。SHALL NOT 为只装一个文件的桶再套一层目录（即不存在 `pitfalls/README.md`、`patterns/README.md` 这类形态）。决策 SHALL 归 `docs/adr/`，当前状态 SHALL 归语料 `.agents/project/known-defects.md`，规格 SHALL 归 `openspec/specs/`，SHALL NOT 复制进经验层。条目所描述的问题一旦被机制（配置 / lint / 测试 / 生成物）覆盖，该条目 SHALL 退休（删除并在原处记一行"已由 X 取代"）。

#### Scenario: 一条经验可以落机制

- **WHEN** 新踩的坑违反后能被机器查出（如行尾、格式、依赖方向）
- **THEN** 该约束落在配置或 lint 规则上，不写入经验层；已有条目在机制落地后退休

#### Scenario: 同一经验只写一处

- **WHEN** 同一条经验在经验层与语料目录都被记录
- **THEN** 保留一处、另一处删除或改为指针（本仓实证：`hermes/pitfalls` 与 `.agents/project/pitfalls.md` 曾两处都记"权限缓存失效覆盖不全"）

#### Scenario: 遍历经验层只见平铺文件

- **WHEN** 列出 `docs/experience/` 的全部内容
- **THEN** 只有 `README.md`、`pitfalls.md`、`patterns.md` 三个文件，不存在内容为单个 `README.md` 的桶目录
