## MODIFIED Requirements

### Requirement: 文档自检的覆盖范围与检查项

仓库 SHALL 提供一个零依赖的文档自检命令 `pnpm docs:check`，检查四类会静默腐烂的问题：① 相对链接可达（按被检文件自身目录解析，而非仓库根）；② 文档中提到的命令真实存在（与 `package.json` 的 scripts 及包级 `bin` 对齐，且区分命令与散文短语）；③ 无指向根文件的 `§` 章节号指针；④ 语料目录不含 `README.md` 索引。检查范围 SHALL 覆盖：根文件 + 语料目录（递归）+ 仓库内任何目录级 `AGENTS.md` + `docs/`、`docs/experience/`。

#### Scenario: 死链被拦截

- **WHEN** 任一被检文件中的相对链接指向不存在的位置
- **THEN** 自检以非零退出码报出该文件与该链接目标

#### Scenario: 故意违规探针可拦住

- **WHEN** 在被检范围内放入一个故意违反上述任一类规则的文件
- **THEN** 自检报错并以非零退出码结束

#### Scenario: 不误报

- **WHEN** 文本中出现指向**其他**文档的章节号（如 `playbook §4`）、散文中的动词短语（如 `make sure`）、代码围栏内的模板占位（如 `[<路径>](<路径>)`）、以及脚本通配形态（如 `npm run test:*`）
- **THEN** 自检保持静默，不产生任何发现
