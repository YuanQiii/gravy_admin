## MODIFIED Requirements

### Requirement: 经验层的内容类型与条目退休

`docs/experience/` SHALL 只收纳"过去时"的经验，且 SHALL 保持**平铺**：库自身一个 `README.md`，两个桶各一个文件——踩坑 `pitfalls.md`、可复用模式 `patterns.md`。SHALL NOT 为只装一个文件的桶再套一层目录（即不存在 `pitfalls/README.md`、`patterns/README.md` 这类形态）。决策 SHALL 归 `docs/adr/`，当前状态 SHALL 归根文件的「已知缺陷与待确认」，规格 SHALL 归 `openspec/specs/`，SHALL NOT 复制进经验层。条目所描述的问题一旦被机制（配置 / lint / 测试 / 生成物）覆盖，该条目 SHALL 退休（删除并在原处记一行"已由 X 取代"）。

#### Scenario: 一条经验可以落机制

- **WHEN** 新踩的坑违反后能被机器查出（如行尾、格式、依赖方向）
- **THEN** 该约束落在配置或 lint 规则上，不写入经验层；已有条目在机制落地后退休

#### Scenario: 同一经验只写一处

- **WHEN** 同一条经验在经验层与语料目录都被记录
- **THEN** 保留一处、另一处删除或改为指针（本仓实证：`hermes/pitfalls` 与 `.agents/project/pitfalls.md` 曾两处都记"权限缓存失效覆盖不全"）

#### Scenario: 遍历经验层只见平铺文件

- **WHEN** 列出 `docs/experience/` 的全部内容
- **THEN** 只有 `README.md`、`pitfalls.md`、`patterns.md` 三个文件，不存在内容为单个 `README.md` 的桶目录
