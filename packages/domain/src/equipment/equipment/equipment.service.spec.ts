/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/require-await */
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService, SoftDeleteService } from '@gvray/core';
import { EquipmentService } from './equipment.service';

/**
 * 设备详情 / 关联滤清器读路径与 attachFilters 写路径的单测。
 *
 * 使用手写 Prisma mock（而非 test/harness 的通用 mock），以便逐条断言
 * where 条件与返回值——本文件校验的是"读路径过滤软删、响应不含自增 id"
 * 这类契约，mock 就是这些契约的唯一观测点。
 */
function createPrismaMock() {
  const prisma: any = {
    equipment: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    filter: {
      findMany: jest.fn(),
    },
    equipmentFilter: {
      findMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: any) => unknown) => cb(prisma)),
  };
  return prisma;
}

function createService(prisma: any) {
  return new EquipmentService(
    prisma as PrismaService,
    {} as ConfigService,
    {} as SoftDeleteService,
  );
}

const rawFilter = {
  id: 1,
  filterId: 'f-1',
  model: 'FILTER-001',
  typeName: 'OIL_FILTER',
  status: 'enabled',
  deletedAt: null,
  createdById: null,
  updatedById: null,
};

const rawEquipment = {
  equipmentId: 'e-1',
  model: 'X200',
  brandName: 'Bosch',
  status: 'enabled',
  deletedAt: null,
  equipmentFilters: [{ id: 9, filter: rawFilter }],
};

describe('EquipmentService 关联滤清器读路径', () => {
  it('admin findOne：关联条件只过滤软删，不做 status 限制', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue(rawEquipment);
    const service = createService(prisma);

    await service.findOne('e-1');

    const include = prisma.equipment.findUnique.mock.calls[0][0].include;
    expect(include.equipmentFilters.where).toEqual({
      deletedAt: null,
      filter: { deletedAt: null },
    });
  });

  it('B2C findOne：关联条件额外限制 filter.status=enabled 且未软删', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue(rawEquipment);
    const service = createService(prisma);

    await service.findOne('e-1', { visibility: 'anonymous' });

    const include = prisma.equipment.findUnique.mock.calls[0][0].include;
    expect(include.equipmentFilters.where).toEqual({
      deletedAt: null,
      filter: { status: 'enabled', deletedAt: null },
    });
  });

  it('findOne 只映射滤清器业务字段，不暴露 id/deletedAt/审计人', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue(rawEquipment);
    const service = createService(prisma);

    const result = await service.findOne('e-1');

    expect(result.equipmentFilters).toHaveLength(1);
    const item = result.equipmentFilters![0];
    expect(item).toMatchObject({
      filterId: 'f-1',
      model: 'FILTER-001',
      typeName: 'OIL_FILTER',
    });
    // @Exclude 字段在实例上仍是 own property（值为 undefined），
    // 真正对外可见的判据是序列化结果。
    const serialized = JSON.parse(JSON.stringify(item));
    expect(serialized).not.toHaveProperty('id');
    expect(serialized).not.toHaveProperty('deletedAt');
    expect(serialized).not.toHaveProperty('createdById');
    expect(serialized).not.toHaveProperty('updatedById');
  });

  it('listFilters：读路径过滤设备关联与滤清器自身的软删', async () => {
    const prisma = createPrismaMock();
    prisma.equipmentFilter.findMany.mockResolvedValue([
      { id: 9, filter: rawFilter },
    ]);
    const service = createService(prisma);

    const result = await service.listFilters('e-1');

    expect(prisma.equipmentFilter.findMany.mock.calls[0][0].where).toEqual({
      equipmentId: 'e-1',
      deletedAt: null,
      filter: { deletedAt: null },
    });
    const serialized = JSON.parse(JSON.stringify(result[0]));
    expect(serialized).not.toHaveProperty('id');
    expect(serialized).not.toHaveProperty('deletedAt');
    expect(serialized).not.toHaveProperty('createdById');
  });
});

describe('EquipmentService.attachFilters', () => {
  it('设备不存在 → 404', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue(null);
    const service = createService(prisma);

    await expect(service.attachFilters('e-1', ['f-1'])).rejects.toThrow(
      NotFoundException,
    );
  });

  it('设备已软删 → 404', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({
      deletedAt: new Date(),
    });
    const service = createService(prisma);

    await expect(service.attachFilters('e-1', ['f-1'])).rejects.toThrow(
      NotFoundException,
    );
  });

  it('滤清器不存在 / 非启用 / 已软删 → 400', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({ deletedAt: null });
    prisma.filter.findMany.mockResolvedValue([]);
    const service = createService(prisma);

    await expect(service.attachFilters('e-1', ['f-1'])).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.filter.findMany.mock.calls[0][0].where).toEqual({
      filterId: { in: ['f-1'] },
      status: 'enabled',
      deletedAt: null,
    });
  });

  it('重复 filterId 去重，existing 跳过，added 取 createMany.count', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({ deletedAt: null });
    prisma.filter.findMany.mockResolvedValue([
      { filterId: 'f-1' },
      { filterId: 'f-2' },
    ]);
    prisma.equipmentFilter.findMany.mockResolvedValue([{ filterId: 'f-1' }]);
    prisma.equipmentFilter.createMany.mockResolvedValue({ count: 1 });
    const service = createService(prisma);

    const result = await service.attachFilters('e-1', ['f-1', 'f-2', 'f-2']);

    expect(prisma.equipmentFilter.createMany).toHaveBeenCalledWith({
      data: [{ equipmentId: 'e-1', filterId: 'f-2' }],
      skipDuplicates: true,
    });
    expect(result).toEqual({ added: 1, skipped: 1 });
  });

  it('全部已存在 → added=0，不调用 createMany', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({ deletedAt: null });
    prisma.filter.findMany.mockResolvedValue([{ filterId: 'f-1' }]);
    prisma.equipmentFilter.findMany.mockResolvedValue([{ filterId: 'f-1' }]);
    const service = createService(prisma);

    const result = await service.attachFilters('e-1', ['f-1', 'f-1']);

    expect(prisma.equipmentFilter.createMany).not.toHaveBeenCalled();
    expect(result).toEqual({ added: 0, skipped: 1 });
  });
});

describe('EquipmentService.removeMany', () => {
  it('返回 updateMany 的实际影响行数', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.updateMany.mockResolvedValue({ count: 2 });
    const service = createService(prisma);

    await expect(service.removeMany(['e-1', 'e-2', 'e-3'])).resolves.toBe(2);
  });
});

describe('EquipmentService.restore', () => {
  it('记录不存在 → 404', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue(null);
    const service = createService(prisma);

    await expect(service.restore('e-1')).rejects.toThrow(NotFoundException);
  });

  it('记录未软删 → 409，不做恢复写入', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({
      equipmentId: 'e-1',
      deletedAt: null,
    });
    const service = createService(prisma);

    await expect(service.restore('e-1')).rejects.toThrow(ConflictException);
    expect(prisma.equipment.update).not.toHaveBeenCalled();
  });

  it('复合唯一键存在活跃冲突 → 409', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({
      equipmentId: 'e-1',
      brandName: 'Bosch',
      model: 'X200',
      deletedAt: new Date(),
    });
    prisma.equipment.findFirst.mockResolvedValue({ equipmentId: 'e-2' });
    const service = createService(prisma);

    await expect(service.restore('e-1')).rejects.toThrow(ConflictException);
    expect(prisma.equipment.findFirst.mock.calls[0][0].where).toEqual({
      brandName: 'Bosch',
      model: 'X200',
      NOT: { equipmentId: 'e-1' },
      deletedAt: null,
    });
  });

  it('成功恢复：清空 deletedAt 并写 updatedById', async () => {
    const prisma = createPrismaMock();
    prisma.equipment.findUnique.mockResolvedValue({
      equipmentId: 'e-1',
      brandName: 'Bosch',
      model: 'X200',
      status: 'enabled',
      deletedAt: new Date(),
    });
    prisma.equipment.findFirst.mockResolvedValue(null);
    prisma.equipment.update.mockResolvedValue({
      equipmentId: 'e-1',
      brandName: 'Bosch',
      model: 'X200',
      status: 'enabled',
      deletedAt: null,
    });
    const service = createService(prisma);

    const result = await service.restore('e-1', 'u-1');

    expect(prisma.equipment.update).toHaveBeenCalledWith({
      where: { equipmentId: 'e-1' },
      data: { deletedAt: null, updatedById: 'u-1' },
    });
    expect(result.equipmentId).toBe('e-1');
  });
});
