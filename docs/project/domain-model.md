# 领域模型

> 知识文档：记录业务概念与关系。规范见 `docs/standards/`。
> 最后核对 2026-12-03 ｜ 事实来源：`prisma/schema.prisma`、`packages/domain/src`

## 1. 概念总览

| 概念 | 模型 | 说明 |
| --- | --- | --- |
| 后台用户 | `User` | 后台账号，带部门、岗位、角色；`userId` 为对外标识 |
| 角色 / 权限 / 菜单 | `Role`、`Permission`、`Menu` | RBAC 三件套，权限码为 `domain:resource:action` 形式 |
| 组织 | `Department`、`Position`、`UserPosition` | 部门树与岗位，用户可多岗 |
| 客户 | `Customer` | B2C 身份，与 `User` **完全独立**；`openid` 唯一，可为空 |
| 客户地址 | `CustomerAddress` | 收货地址，**硬删**（无 `deletedAt`） |
| 设备品牌 | `EquipmentBrand` | 含 `isHot` / `hotOrder`，用于热门品牌排序 |
| 设备目录 | `EquipmentCatalog` | 设备的分类维度 |
| 滤清器类型 | `FilterType` | 滤清器分类（`name` + `code` 唯一） |
| 设备 | `Equipment` | 品牌、型号、生产日期区间、发动机参数、目录 |
| 滤清器 | `Filter` | 型号（唯一）、`gencode`、尺寸族、`compatibility` JSON |
| 适配关系 | `EquipmentFilter` | 设备与滤清器的多对多矩阵，带软删 |
| 询价单 | `Inquiry` | 状态机主体；客户联系信息与收货地址为快照 |
| 询价明细 | `InquiryLine` | 数量、单价、小计；产品名 / 型号 / 类型为快照 |
| 收藏 / 浏览历史 | `CustomerFavorite`、`CustomerHistory` | 客户 × 滤清器唯一，历史带 `visitedAt` |

## 2. 核心关系

- `Equipment` **多对多** `Filter`，经 `EquipmentFilter`：`@@unique([equipmentId, filterId])`，两侧 `onDelete: Cascade`，关系本身有 `deletedAt`。
- `Equipment` → `EquipmentBrand` / `EquipmentCatalog`：`onDelete: Restrict`，即品牌或目录被设备引用时不可删除。
- `Inquiry` → `InquiryLine`：一对多，`onDelete: Cascade`；明细行软删，读路径过滤 `deletedAt: null`。
- `InquiryLine` → `Filter`：可为空，`onDelete: SetNull`——滤清器被删不带走明细，靠快照字段保展示。
- `Inquiry` → `Customer`：可为空（后台可代客建单），`onDelete: Restrict`。
- `CustomerAddress` → `Inquiry`：`Inquiry.shippingAddressId` 为**引用**，`onDelete: SetNull`；真正的展示真值是快照字段。
- `Customer` → `CustomerFavorite` / `CustomerHistory`：`onDelete: Cascade`。

## 3. 不变量

1. **两套身份不混用**：后台 `User` 与 B2C `Customer` 是两张表、两套 JWT、两套守卫；`Inquiry` 同时有 `createdById`（User）与 `customerId`（Customer），可分别记录操作人与归属客户。
2. **适配矩阵唯一**：同一设备与同一滤清器只能有一条适配记录；解除适配用软删，不物理删除。
3. **快照冻结**：询价单的客户名/邮箱/电话、收货地址七字段、明细的产品名/型号/类型，在创建时点冻结，不随源数据修改而漂移。
4. **金额可推导**：`subtotal = quantity × unitPrice`，`totalAmount = Σ subtotal`，由 `InquiryPricingService` 唯一负责；`unitPrice` 为 `null` 表示未报价，`0` 会被读成免费，因此不写 `0`。
5. **状态与时间戳一一对应**：一次流转只写目标状态那一个时间戳；历史时间戳不清空（先提交后取消的单据同时保留 `submittedAt` 与 `cancelledAt`）。
6. **软删是默认，硬删要理由**：业务实体带 `deletedAt`；`CustomerAddress` 是已知例外（地址存在即可用，无软删态）。
7. **对外标识用 uuid**：`Int id` 只作内部主键；API 契约暴露 `equipmentId` / `filterId` / `inquiryId` 等字符串。

## 4. 三个易混的分类维度

`EquipmentBrand`（谁造的）、`EquipmentCatalog`（设备属于哪一类）、`FilterType`（滤清器属于哪一类）是**三个独立维度**，不是层级关系；设备与滤清器各自的分类由 `catalogId` / `typeName` 承担，且都冗余了名称字段用于展示。

## 5. 待确认

- `Filter.annb` / `bynb` 的业务含义。已知：两个字段在 DTO 与 schema 中透传入库，`filters.service.ts` 不做计算、校验或条件分支；业务语义未找到说明（检索范围：schema、`packages/domain/src/equipment`）。
- `Filter.compatibility` 的 JSON 结构与消费方。已知：后台创建/更新滤清器时原样写入，响应原样返回（`packages/domain/src/equipment/filters/filters.service.ts`）；无业务读取或校验。
- `EquipmentCatalog` 与 `FilterType` 是否需要跨维度映射（未找到关联表）。
