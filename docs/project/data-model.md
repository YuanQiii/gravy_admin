# 数据模型

> 知识文档：记录数据如何组织。规范见 `docs/standards/`。
> 最后核对 2026-12-03 ｜ 事实来源：`prisma/schema.prisma`（31 个 model）

## 1. 分组

| 分组 | 模型 |
| --- | --- |
| 身份与权限（11） | `User`、`UserSettings`、`Role`、`UserRole`、`Permission`、`RolePermission`、`RoleDepartment`、`Menu`、`Department`、`Position`、`UserPosition` |
| 系统支撑（8） | `DictionaryType`、`DictionaryItem`、`Config`、`LoginLog`、`RefreshToken`、`OperationLog`、`Notice`、`UserNoticeRead` |
| 设备域（6） | `EquipmentBrand`、`EquipmentCatalog`、`FilterType`、`Equipment`、`Filter`、`EquipmentFilter` |
| 询价域（2） | `Inquiry`、`InquiryLine` |
| 客户域（4） | `Customer`、`CustomerAddress`、`CustomerFavorite`、`CustomerHistory` |

## 2. 通用约定

- **双主键**：每张表都有自增 `Int id` 作内部主键，另有对外 `String <实体>Id @unique @default(uuid())`；外键一律引用 uuid 列，不引用 `id`。
- **软删**：业务实体带 `deletedAt DateTime?`，并在 `deletedAt` 上建索引；唯一例外是 `CustomerAddress`（硬删，注释说明「地址存在即可用」）。
- **审计字段**：多数业务表带 `createdById` / `updatedById`（引用 `User.userId`，`onDelete: Restrict`）与 `createdAt` / `updatedAt`。
- **表名**：模型用 PascalCase，`@@map` 到 snake_case 复数（`inquiries`、`equipment_filters`、`customer_favorites`）。
- **金额与尺寸**：金额 `Decimal(12,2)`，尺寸/容积/重量 `Decimal(10,2)` 或 `(10,3)`；不使用浮点类型。
- **状态**：统一用 `String @db.VarChar(16)`，默认 `enabled`，取值小写（`enabled` / `disabled` / `draft` / `submitted` …）。

## 3. 关键约束与级联

| 约束 | 位置 | 行为 |
| --- | --- | --- |
| 设备 × 滤清器唯一 | `EquipmentFilter` 的 `@@unique([equipmentId, filterId])` | 重复适配被拒绝；解除适配用软删 |
| 收藏 / 历史唯一 | `CustomerFavorite`、`CustomerHistory` 的 `@@unique([customerId, filterId])` | 同一客户对同一滤清器只有一条 |
| 明细随单删除 | `InquiryLine.inquiry` | `onDelete: Cascade` |
| 明细不随滤清器删除 | `InquiryLine.filter` | `onDelete: SetNull`，靠快照字段保展示 |
| 设备引用品牌/目录 | `Equipment.brand` / `Equipment.catalog` | `onDelete: Restrict`，被引用时不可删 |
| 询价引用客户 | `Inquiry.customer` | `onDelete: Restrict`；`customerId` 可为空（后台代建单） |
| 地址引用 | `Inquiry.shippingAddressId` | `onDelete: SetNull`，展示以快照字段为准 |

## 4. 快照字段

- `Inquiry`：`customerName` / `customerEmail` / `customerPhone`（联系人快照）+ `shippingReceiver` / `shippingPhone` / `shippingProvince` / `shippingCity` / `shippingDistrict` / `shippingDetailAddress` / `shippingZipCode`（地址快照）。
- `InquiryLine`：`productName` / `model` / `typeName`（产品快照）。
- 快照在创建时写入，之后不随源数据变化；`shippingAddressId` 与 `filterId` 降级为溯源引用。

## 5. 索引

高频索引集中在：`deletedAt`（软删过滤）、`status`、`customerId`、`createdById`、`inquiryId`、`filterId`、`visitedAt`；`CustomerHistory` 另有 `(customerId, visitedAt)` 复合索引支撑「最近浏览」。

## 6. 待确认

- `UserSettings` 的具体键集合与用途（未找到读取代码；检索范围：`apps/admin/src/modules/system`）。
- `Menu` / `Permission` 的动态扫描来源与缓存策略细节（`scripts/check-permissions.ts` 与 `scripts/check-menus.ts` 的用途未在文档中说明）。
- `Notice` / `UserNoticeRead` 是否有前端消费（仓库内只有管理端接口）。
