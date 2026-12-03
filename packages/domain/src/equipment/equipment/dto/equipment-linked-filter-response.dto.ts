import { FilterResponseDto } from '../../filters/dto/filter-response.dto';

/**
 * 设备详情中关联滤清器的响应项。
 *
 * 只继承滤清器的业务字段（无自增 id / deletedAt / 审计人），
 * 用于替代此前直接展开 Prisma `equipmentFilter` 原始对象的做法。
 */
export class EquipmentLinkedFilterResponseDto extends FilterResponseDto {}
